/**
 * Automated Verification Test Suite for Resend Email Integration & Webhook System
 */

import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import crypto from "crypto";
import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { getResendClient, getSenderEmail, getAdminNotificationEmail } from "../src/lib/resend/client";
import { verifyResendWebhook, WebhookVerificationError } from "../src/lib/resend/webhook";
import {
  renderCustomerConfirmationEmail,
  renderAdminNotificationEmail,
  renderEnquiryStatusUpdateEmail,
  renderFollowUpReminderEmail,
  renderEmployeeInvitationEmail,
  escapeHtml,
} from "../src/services/email-templates";
import {
  sendEmail,
  queueEmail,
  processEmailOutbox,
  applyWebhookEventToEmailLog,
} from "../src/services/email.service";
import { EmailLog } from "../src/models/EmailLog";
import { EmailOutbox } from "../src/models/EmailOutbox";
import { WebhookEvent } from "../src/models/WebhookEvent";
import { Customer } from "../src/models/Customer";
import { Enquiry } from "../src/models/Enquiry";

function generateSvixSignature(secret: string, id: string, timestamp: number, body: string): string {
  const secretKey = secret.startsWith("whsec_")
    ? Buffer.from(secret.replace("whsec_", ""), "base64")
    : Buffer.from(secret, "utf-8");
  const toSign = `${id}.${timestamp}.${body}`;
  const sig = crypto.createHmac("sha256", secretKey).update(toSign).digest("base64");
  return `v1,${sig}`;
}

async function runTestSuite() {
  console.log("=== RESEND EMAIL & WEBHOOK VERIFICATION TEST SUITE ===\n");
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string) {
    if (condition) {
      console.log(`  ✓ ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ FAILED: ${desc}`);
      failed++;
    }
  }

  await connectToDatabase();

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Resend Client & Configuration
    // -------------------------------------------------------------------------
    console.log("[Test 1: Resend Client & Config]");
    assert(typeof getSenderEmail() === "string" && getSenderEmail().length > 0, "Sender email configured");
    assert(typeof getAdminNotificationEmail() === "string" && getAdminNotificationEmail().includes("@"), "Admin recipient configured");
    assert(getResendClient() !== null, "Resend client initialized successfully with API key");

    // -------------------------------------------------------------------------
    // TEST 2: Template Rendering & HTML Escaping
    // -------------------------------------------------------------------------
    console.log("\n[Test 2: Template Rendering & HTML Escaping]");
    const xssPayload = '<script>alert("xss")</script>&<"\'';
    const escaped = escapeHtml(xssPayload);
    assert(!escaped.includes("<script>"), "HTML special characters safely escaped");
    assert(escaped.includes("&lt;script&gt;"), "Tags converted to safe entities");

    const customerEmail = renderCustomerConfirmationEmail({
      customerName: `Alice <script>alert(1)</script>`,
      enquiryId: "ITG-2026-TEST01",
      serviceCategory: "Microsoft 365 help",
      issueDescription: `Outlook issue <img src="x" onerror="alert(2)">`,
    });
    assert(!customerEmail.html.includes("<script>"), "Customer template protects against HTML injection");
    assert(customerEmail.html.includes("ITG-2026-TEST01"), "Customer template contains reference ID");
    assert(customerEmail.text.includes("ITG-2026-TEST01"), "Customer plain-text fallback contains reference ID");

    const adminEmail = renderAdminNotificationEmail({
      customerName: "Bob Smith",
      email: "bob@example.com",
      serviceCategory: "One-off Fix ($99)",
      issueDescription: "Computer running slow",
      enquiryId: "ITG-2026-TEST02",
      crmLink: "http://localhost:3001/enquiries/123",
    });
    assert(adminEmail.html.includes("bob@example.com"), "Admin template includes customer details");
    assert(adminEmail.html.includes("http://localhost:3001/enquiries/123"), "Admin template contains CRM link");
    assert(adminEmail.text.includes("Computer running slow"), "Admin text fallback contains issue description");

    const statusEmail = renderEnquiryStatusUpdateEmail({
      customerName: "Charlie",
      enquiryId: "ITG-2026-TEST03",
      serviceCategory: "Antivirus & security help",
      newStatus: "In Progress",
      updateNote: "Technician assigned and analyzing system logs.",
    });
    assert(statusEmail.html.includes("In Progress"), "Status update email renders new status");
    assert(statusEmail.text.includes("Technician assigned"), "Status update email renders notes");

    const reminderEmail = renderFollowUpReminderEmail({
      recipientName: "Tech Sarah",
      enquiryId: "ITG-2026-TEST04",
      customerName: "Alice Walker",
      notes: "Follow up regarding antivirus scan results",
      crmLink: "http://localhost:3001/enquiries/456",
    });
    assert(reminderEmail.html.includes("Follow up regarding antivirus scan"), "Follow-up email renders task details");
    assert(reminderEmail.text.includes("Alice Walker"), "Follow-up text fallback includes customer name");

    const inviteEmail = renderEmployeeInvitationEmail({
      employeeEmail: "newtech@itgeek.com.au",
      role: "technician",
      invitationLink: "http://localhost:3001/accept-invitation?token=xyz",
      inviterName: "Super Admin",
    });
    assert(inviteEmail.html.includes("accept-invitation?token=xyz"), "Invitation email renders activation link");
    assert(inviteEmail.text.includes("48 hours"), "Invitation text fallback notes expiration");

    // -------------------------------------------------------------------------
    // TEST 3: Webhook Signature Verification
    // -------------------------------------------------------------------------
    console.log("\n[Test 3: Webhook Signature Verification]");
    const webhookSecret = "whsec_MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE";
    const svixId = `msg_test_${Date.now()}`;
    const nowSec = Math.floor(Date.now() / 1000);
    const validBody = JSON.stringify({
      type: "email.delivered",
      created_at: new Date().toISOString(),
      data: { email_id: "re_test_email_001" },
    });
    const validSig = generateSvixSignature(webhookSecret, svixId, nowSec, validBody);

    const verified = verifyResendWebhook({
      payload: validBody,
      headers: { id: svixId, timestamp: String(nowSec), signature: validSig },
      secret: webhookSecret,
    });
    assert(verified.type === "email.delivered", "Valid Svix signature verified successfully");

    let rejectedInvalid = false;
    try {
      verifyResendWebhook({
        payload: validBody,
        headers: { id: svixId, timestamp: String(nowSec), signature: "v1,invalid_signature_hash" },
        secret: webhookSecret,
      });
    } catch (e: any) {
      if (e instanceof WebhookVerificationError) rejectedInvalid = true;
    }
    assert(rejectedInvalid, "Tampered / invalid signature correctly rejected (401)");

    let rejectedMissing = false;
    try {
      verifyResendWebhook({
        payload: validBody,
        headers: { id: svixId, timestamp: null, signature: validSig },
        secret: webhookSecret,
      });
    } catch (e: any) {
      if (e instanceof WebhookVerificationError) rejectedMissing = true;
    }
    assert(rejectedMissing, "Missing Svix header correctly rejected (401)");

    let rejectedExpired = false;
    try {
      const expiredSec = nowSec - 600;
      const expiredSig = generateSvixSignature(webhookSecret, svixId, expiredSec, validBody);
      verifyResendWebhook({
        payload: validBody,
        headers: { id: svixId, timestamp: String(expiredSec), signature: expiredSig },
        secret: webhookSecret,
        toleranceSeconds: 300,
      });
    } catch (e: any) {
      if (e instanceof WebhookVerificationError) rejectedExpired = true;
    }
    assert(rejectedExpired, "Expired webhook timestamp rejected (replay attack prevention)");

    // -------------------------------------------------------------------------
    // TEST 4: Live Resend Email Sending & EmailLog Creation
    // (Using official Resend testing sink: delivered@resend.dev)
    // -------------------------------------------------------------------------
    console.log("\n[Test 4: Live Resend Sending & EmailLog Creation]");
    const sendResult = await sendEmail({
      to: "delivered@resend.dev",
      subject: "Test Real Resend Delivery",
      html: "<p>IT Geek CRM Automated Verification</p>",
      text: "IT Geek CRM Automated Verification",
      type: "customer_confirmation",
    });
    assert(sendResult.success === true, "Live Resend API returned success");
    assert(typeof sendResult.resendEmailId === "string" && sendResult.resendEmailId.length > 5, `Live Resend Email ID returned (${sendResult.resendEmailId})`);

    const createdLog = await EmailLog.findOne({ resendEmailId: sendResult.resendEmailId });
    assert(createdLog !== null, "EmailLog record created in MongoDB");
    assert(createdLog?.status === "sent", "EmailLog initial status is 'sent'");
    assert(createdLog?.recipient === "delivered@resend.dev", "Recipient recorded in EmailLog");

    // -------------------------------------------------------------------------
    // TEST 5: Webhook Status Transitions & Ordering Rules
    // -------------------------------------------------------------------------
    console.log("\n[Test 5: Webhook Status Transitions & Ordering Rules]");
    const testEmailId = sendResult.resendEmailId!;

    // 5a. email.opened sets openedAt and preserves delivery status
    await applyWebhookEventToEmailLog({
      type: "email.opened",
      created_at: new Date().toISOString(),
      data: { email_id: testEmailId },
    });
    const logAfterOpen = await EmailLog.findOne({ resendEmailId: testEmailId });
    assert(logAfterOpen?.openedAt !== undefined, "email.opened sets openedAt timestamp");
    assert(logAfterOpen?.status === "sent", "email.opened does NOT change delivery status");

    // 5b. email.delivered sets status to delivered
    await applyWebhookEventToEmailLog({
      type: "email.delivered",
      created_at: new Date().toISOString(),
      data: { email_id: testEmailId },
    });
    const logAfterDelivered = await EmailLog.findOne({ resendEmailId: testEmailId });
    assert(logAfterDelivered?.status === "delivered", "email.delivered updates status to 'delivered'");
    assert(logAfterDelivered?.deliveredAt !== undefined, "email.delivered sets deliveredAt timestamp");

    // 5c. Delayed event arriving AFTER delivered should NOT overwrite delivered!
    await applyWebhookEventToEmailLog({
      type: "email.delivery_delayed",
      created_at: new Date().toISOString(),
      data: { email_id: testEmailId },
    });
    const logAfterDelayed = await EmailLog.findOne({ resendEmailId: testEmailId });
    assert(logAfterDelayed?.status === "delivered", "Delayed event does NOT overwrite later delivered status");

    // 5d. email.clicked sets clickedAt and preserves delivered status
    await applyWebhookEventToEmailLog({
      type: "email.clicked",
      created_at: new Date().toISOString(),
      data: { email_id: testEmailId, click: { link: "https://itgeek.com.au" } },
    });
    const logAfterClick = await EmailLog.findOne({ resendEmailId: testEmailId });
    assert(logAfterClick?.clickedAt !== undefined, "email.clicked sets clickedAt timestamp");
    assert(logAfterClick?.status === "delivered", "email.clicked preserves delivered status");

    // -------------------------------------------------------------------------
    // TEST 6: Bounce & Complaint Recipient Suppression
    // -------------------------------------------------------------------------
    console.log("\n[Test 6: Bounce & Complaint Recipient Suppression]");
    const testSuffix = Date.now();
    const bounceEmail = `bounced_customer_${testSuffix}@itgeek.com.au`;
    const customerRecord = await Customer.create({
      name: "Bounced Customer",
      email: bounceEmail,
      normalizedEmail: bounceEmail.toLowerCase(),
      totalEnquiries: 1,
    });

    const mockBounceId = `bounce_test_${testSuffix}`;
    await EmailLog.create({
      resendEmailId: mockBounceId,
      recipient: bounceEmail,
      to: [bounceEmail],
      from: getSenderEmail(),
      subject: "Testing Bounce Event",
      type: "customer_confirmation",
      status: "sent",
    });

    // Fire email.bounced webhook event
    await applyWebhookEventToEmailLog({
      type: "email.bounced",
      created_at: new Date().toISOString(),
      data: {
        email_id: mockBounceId,
        to: [bounceEmail],
        bounce: { message: "550 5.1.1 User unknown", type: "hard" },
      },
    });

    const updatedCustomer = await Customer.findOne({ normalizedEmail: bounceEmail });
    assert(updatedCustomer?.emailStatus === "bounced", "Customer emailStatus updated to 'bounced' on hard bounce");

    // Subsequent sends to this recipient are blocked
    const suppressedSend = await sendEmail({
      to: bounceEmail,
      subject: "Should Be Suppressed",
      html: "<p>Blocked</p>",
      type: "customer_confirmation",
    });
    assert(suppressedSend.status === "suppressed", "Subsequent email to bounced recipient is safely suppressed");
    assert(suppressedSend.success === false, "Suppressed email returns success: false");

    // -------------------------------------------------------------------------
    // TEST 7: Durable Webhook Event Idempotency
    // -------------------------------------------------------------------------
    console.log("\n[Test 7: Webhook Event Idempotency]");
    const eventId = `evt_idempotency_test_${testSuffix}`;
    await WebhookEvent.create({
      provider: "resend",
      eventId,
      eventType: "email.delivered",
      receivedAt: new Date(),
      processingStatus: "processed",
      payload: { test: true },
    });

    let duplicateCaught = false;
    try {
      await WebhookEvent.create({
        provider: "resend",
        eventId,
        eventType: "email.delivered",
        receivedAt: new Date(),
        processingStatus: "processed",
        payload: { test: true },
      });
    } catch (e: any) {
      if (e.code === 11000) duplicateCaught = true;
    }
    assert(duplicateCaught, "Duplicate webhook event prevented by compound unique index");

    // -------------------------------------------------------------------------
    // TEST 8: Outbox Queueing & Delivery Recovery
    // -------------------------------------------------------------------------
    console.log("\n[Test 8: Outbox Queueing & Delivery Recovery]");
    const outboxKey = `test_outbox_key_${testSuffix}`;
    const queuedRecord = await queueEmail({
      to: "delivered@resend.dev",
      subject: "Test Outbox Reliable Queue",
      html: "<p>Outbox test</p>",
      text: "Outbox test",
      type: "customer_confirmation",
      idempotencyKey: outboxKey,
    });
    assert(queuedRecord.status === "queued", "Email created with status 'queued'");
    assert(queuedRecord.idempotencyKey === outboxKey, "Email stored with stable idempotencyKey");

    // Process outbox worker
    const workerResult = await processEmailOutbox(5);
    assert(workerResult.processed > 0, "Outbox worker selected eligible queued items");

    const processedOutbox = await EmailOutbox.findById(queuedRecord._id);
    assert(processedOutbox?.status === "sent", "Outbox record successfully transitioned to 'sent'");
    assert(typeof processedOutbox?.resendEmailId === "string", `Outbox recorded Resend Email ID (${processedOutbox?.resendEmailId})`);

    // Cleanup test records
    await Customer.deleteOne({ _id: customerRecord._id });
    await EmailOutbox.deleteOne({ _id: queuedRecord._id });
    await EmailLog.deleteMany({ recipient: { $in: [bounceEmail, "delivered@resend.dev"] } });
    await WebhookEvent.deleteOne({ eventId });

    console.log(`\n========================================`);
    console.log(`Test Results: Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
    console.log(`========================================\n`);

    if (failed > 0) {
      process.exit(1);
    }
  } finally {
    await disconnectDatabase();
  }
}

runTestSuite().catch((err) => {
  console.error("Test suite fatal error:", err);
  process.exit(1);
});
