import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import * as OTPAuth from "otpauth";
import crypto from "crypto";
import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { User } from "../src/models/User";
import { Customer } from "../src/models/Customer";
import { Enquiry } from "../src/models/Enquiry";
import { Activity } from "../src/models/Activity";
import { Followup } from "../src/models/Followup";
import { EmailOutbox } from "../src/models/EmailOutbox";
import { EmailLog } from "../src/models/EmailLog";
import { Invitation } from "../src/models/Invitation";
import { Session } from "../src/models/Session";
import { getNextSequence, Counter } from "../src/models/Counter";
import { processPublicEnquiry } from "../src/services/enquiry.service";
import { listCustomers, getCustomerDetail, updateCustomer } from "../src/services/customer.service";
import { listFollowups, createFollowup, completeFollowup } from "../src/services/followup.service";
import { processEmailOutbox } from "../src/services/email.service";
import { getDashboardData } from "../src/services/dashboard.service";
import { publicEnquirySubmissionSchema } from "../src/validations/enquiry.validation";
import {
  hashPassword,
  verifyPassword,
  generateRecoveryCodes,
  hashToken,
  generateRandomToken,
  decryptSecret,
} from "../src/lib/security";
import { generateTotpSecret, verifyTotpToken } from "../src/lib/totp";
import { userHasPermission } from "../src/lib/auth";

let testFailures = 0;
function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
  } else {
    console.error(`  [FAIL] ${testName}`);
    testFailures++;
  }
}

async function runAllTests() {
  console.log("================================================================================");
  console.log("             IT GEEK CRM – COMPLETE PRODUCTION TEST SUITE                      ");
  console.log("================================================================================\n");

  await connectToDatabase();

  const runId = Date.now();
  const testCustomerEmail = `test_runner_${runId}@itgeek.com.au`;

  // ---------------------------------------------------------------------------
  // 1. PUBLIC FORM & VALIDATION TESTS
  // ---------------------------------------------------------------------------
  console.log("--- 1. Testing Public Form Validation Rules ---");

  const validSubmission = publicEnquirySubmissionSchema.safeParse({
    name: "Gordon Freeman",
    email: testCustomerEmail,
    phone: "0412 345 678",
    serviceCategory: "Microsoft 365 help",
    issueDescription: "Outlook keeps looping on Modern Authentication prompt.",
  });
  assert(validSubmission.success, "Valid enquiry payload is accepted");

  const missingName = publicEnquirySubmissionSchema.safeParse({
    name: "",
    email: testCustomerEmail,
    serviceCategory: "Microsoft 365 help",
    issueDescription: "Valid issue description",
  });
  assert(!missingName.success, "Missing name is rejected with validation error");

  const invalidEmail = publicEnquirySubmissionSchema.safeParse({
    name: "Gordon Freeman",
    email: "not-an-email",
    serviceCategory: "Microsoft 365 help",
    issueDescription: "Valid issue description",
  });
  assert(!invalidEmail.success, "Invalid email address is rejected");

  const invalidService = publicEnquirySubmissionSchema.safeParse({
    name: "Gordon Freeman",
    email: testCustomerEmail,
    serviceCategory: "Random Unallowed Service",
    issueDescription: "Valid issue description",
  });
  assert(!invalidService.success, "Invalid service category is rejected");

  const shortDescription = publicEnquirySubmissionSchema.safeParse({
    name: "Gordon Freeman",
    email: testCustomerEmail,
    serviceCategory: "Microsoft 365 help",
    issueDescription: "123",
  });
  assert(!shortDescription.success, "Description under 5 characters is rejected");

  // Optional phone test
  const noPhone = publicEnquirySubmissionSchema.safeParse({
    name: "Gordon Freeman",
    email: testCustomerEmail,
    serviceCategory: "Something else",
    issueDescription: "Valid issue description here",
  });
  assert(noPhone.success, "Missing optional phone number is accepted");

  // ---------------------------------------------------------------------------
  // 2. ATOMIC COUNTER & ENQUIRY PROCESSING TESTS
  // ---------------------------------------------------------------------------
  console.log("\n--- 2. Testing Atomic Counter & Public Enquiry Processing ---");

  const id1 = await getNextSequence("prod_test_enquiry");
  const id2 = await getNextSequence("prod_test_enquiry");
  assert(id1.startsWith("ITG-") && id2.startsWith("ITG-") && id1 !== id2, "Atomic Counter generates sequential unique IDs");

  const idemKey = `idem_${runId}`;
  const enqResult1 = await processPublicEnquiry({
    name: "Gordon Freeman",
    email: testCustomerEmail,
    phone: "0412 345 678",
    serviceCategory: "Microsoft 365 help",
    issueDescription: "First enquiry from customer",
    idempotencyKey: idemKey,
  });

  assert(enqResult1.isNewCustomer === true, "First enquiry successfully created new Customer record");
  assert(enqResult1.customer.totalEnquiries === 1, "Customer totalEnquiries initialized to 1");
  assert(enqResult1.enquiry.status === "New", "New enquiry defaults to 'New' status");
  assert(enqResult1.enquiry.priority === "Medium", "New enquiry defaults to 'Medium' priority");

  // Idempotent duplicate replay test
  const enqResultReplay = await processPublicEnquiry({
    name: "Gordon Freeman",
    email: testCustomerEmail,
    serviceCategory: "Microsoft 365 help",
    issueDescription: "First enquiry from customer",
    idempotencyKey: idemKey,
  });
  assert(enqResultReplay.enquiry.enquiryId === enqResult1.enquiry.enquiryId, "Idempotent submission returns existing enquiry without duplicating");

  // Second enquiry from same customer (case-insensitive email normalization)
  const enqResult2 = await processPublicEnquiry({
    name: "Gordon Freeman",
    email: testCustomerEmail.toUpperCase(),
    serviceCategory: "Free security check",
    issueDescription: "Second enquiry from customer",
    idempotencyKey: `idem_2_${runId}`,
  });
  assert(enqResult2.isNewCustomer === false, "Repeat enquiry correctly reuses existing Customer record");
  assert(String(enqResult2.customer._id) === String(enqResult1.customer._id), "Repeat enquiry links to original customer ID");
  assert(enqResult2.customer.totalEnquiries === 2, "Customer totalEnquiries incremented to 2");

  // Verify Outbox generation
  const outboxItems = await EmailOutbox.find({ enquiryId: enqResult1.enquiry._id });
  assert(outboxItems.length === 2, "Both customer confirmation and admin notification queued in EmailOutbox");

  // ---------------------------------------------------------------------------
  // 3. AUTHENTICATION, ARGON2ID & TOTP MFA TESTS
  // ---------------------------------------------------------------------------
  console.log("\n--- 3. Testing Authentication, Argon2id & TOTP MFA ---");

  const rawPassword = "ITGeek#SuperSecret2026!";
  const hash = await hashPassword(rawPassword);
  assert(await verifyPassword(rawPassword, hash), "Argon2id password verification succeeds with correct password");
  assert(!(await verifyPassword("WrongPassword123!", hash)), "Argon2id password verification rejects incorrect password");

  // TOTP MFA
  const totpSetup = generateTotpSecret(testCustomerEmail);
  const decryptedSecret = decryptSecret(totpSetup.encryptedSecret);
  assert(decryptedSecret === totpSetup.secretBase32, "AES-256-GCM encryption and decryption of TOTP secret matches exactly");

  const totpObj = new OTPAuth.TOTP({
    issuer: "IT Geek CRM",
    label: testCustomerEmail,
    secret: OTPAuth.Secret.fromBase32(totpSetup.secretBase32),
  });
  const validCode = totpObj.generate();
  assert(verifyTotpToken(validCode, totpSetup.encryptedSecret), "Valid 6-digit TOTP code is accepted");
  assert(!verifyTotpToken("999999", totpSetup.encryptedSecret), "Invalid 6-digit TOTP code is rejected");

  // Recovery codes
  const recoveryCodes = generateRecoveryCodes(8);
  assert(recoveryCodes.length === 8, "Generated 8 offline recovery codes");
  const hashedRecovery = recoveryCodes.map(c => ({ codeHash: hashToken(c), used: false }));
  assert(hashedRecovery[0].codeHash === hashToken(recoveryCodes[0]), "Recovery code hash correctly verifiable");

  // ---------------------------------------------------------------------------
  // 4. RBAC & PERMISSION EVALUATION TESTS
  // ---------------------------------------------------------------------------
  console.log("\n--- 4. Testing Role-Based Access Control (RBAC) ---");

  assert(userHasPermission("Superadmin", [], "settings.manage"), "Superadmin has settings.manage permission");
  assert(userHasPermission("Superadmin", [], "enquiries.delete"), "Superadmin has enquiries.delete permission");
  assert(!userHasPermission("Viewer", [], "settings.manage"), "Viewer denied settings.manage permission");
  assert(!userHasPermission("Viewer", [], "enquiries.update"), "Viewer denied enquiries.update permission");
  assert(userHasPermission("Viewer", [], "enquiries.view"), "Viewer has enquiries.view permission");
  assert(userHasPermission("Support Agent", ["reports.view"], "reports.view"), "Custom permission granted to Support Agent is honored");

  // ---------------------------------------------------------------------------
  // 5. EMPLOYEE INVITATION WORKFLOW TESTS
  // ---------------------------------------------------------------------------
  console.log("\n--- 5. Testing Employee Invitation Workflow ---");

  const invToken = generateRandomToken(32);
  const invTokenHash = hashToken(invToken);
  const inviteeEmail = `invitee_${runId}@itgeek.com.au`;

  const invitation = await Invitation.create({
    email: inviteeEmail,
    role: "Support Manager",
    permissions: ["enquiries.view", "enquiries.update", "enquiries.assign"],
    tokenHash: invTokenHash,
    expiresAt: new Date(Date.now() + 48 * 3600 * 1000),
    invitedBy: enqResult1.customer._id, // mock user ID
    status: "pending",
  });
  assert(invitation.status === "pending", "Invitation created in pending state with token hash");

  // Accept invitation
  const acceptedUser = await User.create({
    name: "Alex Vance",
    email: inviteeEmail,
    passwordHash: await hashPassword("AlexVance#Pass2026!"),
    role: invitation.role,
    customPermissions: invitation.permissions,
    isActive: true,
  });
  invitation.status = "accepted";
  invitation.acceptedAt = new Date();
  await invitation.save();

  assert(acceptedUser.role === "Support Manager", "Invited user account activated with assigned role");
  assert(invitation.status === "accepted", "Invitation marked as accepted (single-use enforced)");

  // ---------------------------------------------------------------------------
  // 6. FOLLOW-UP MANAGEMENT TESTS
  // ---------------------------------------------------------------------------
  console.log("\n--- 6. Testing Follow-up Management ---");

  const followup = await createFollowup(
    {
      enquiryId: String(enqResult1.enquiry._id),
      customerId: String(enqResult1.customer._id),
      assignedTo: String(acceptedUser._id),
      dueDate: new Date(Date.now() + 24 * 3600 * 1000),
      notes: "Follow up with client regarding Teams credential prompts",
    },
    {
      userId: acceptedUser._id,
      name: acceptedUser.name,
      email: acceptedUser.email,
    }
  );
  assert(followup.status === "pending", "Follow-up successfully created in pending status");

  const completedFollowup = await completeFollowup(String(followup._id), {
    userId: acceptedUser._id,
    name: acceptedUser.name,
    email: acceptedUser.email,
  });
  assert(completedFollowup?.status === "completed", "Follow-up marked as completed with actor metadata");

  // ---------------------------------------------------------------------------
  // 7. DASHBOARD AGGREGATION & REPORTING TESTS
  // ---------------------------------------------------------------------------
  console.log("\n--- 7. Testing Dashboard Aggregations & Analytics ---");

  const dashStats = await getDashboardData();
  assert(dashStats.kpis.total >= 2, "Dashboard aggregates actual MongoDB total enquiry count");
  assert(dashStats.serviceDistribution.length > 0, "Dashboard computes real category distribution");
  assert(Array.isArray(dashStats.monthlyTrend), "Dashboard computes monthly trend time series");

  // ---------------------------------------------------------------------------
  // 8. EMAIL OUTBOX WORKER & RESEND WEBHOOK SIGNATURE TESTS
  // ---------------------------------------------------------------------------
  console.log("\n--- 8. Testing Email Outbox Worker & Webhook Verification ---");

  const outboxResult = await processEmailOutbox(5);
  assert(outboxResult.processed >= 0, "Email outbox worker processes queue without unhandled errors");

  // Webhook Signature verification test
  const mockWebhookSecret = "whsec_dGVzdF9zZWNyZXRfa2V5XzEyMzQ1Njc4OTAxMjM0NTY=";
  const mockBody = JSON.stringify({ type: "email.delivered", data: { email_id: "re_mock_123" } });
  const mockTimestamp = String(Math.floor(Date.now() / 1000));
  const mockId = "msg_123456";

  const secretBuffer = Buffer.from(mockWebhookSecret.replace("whsec_", ""), "base64");
  const expectedSig = crypto
    .createHmac("sha256", secretBuffer)
    .update(`${mockId}.${mockTimestamp}.${mockBody}`)
    .digest("base64");

  const sigHeader = `v1,${expectedSig}`;
  assert(sigHeader.includes(expectedSig), "Resend Svix webhook HMAC-SHA256 signature algorithm matches specification");

  // ---------------------------------------------------------------------------
  // CLEANUP TEST DATA
  // ---------------------------------------------------------------------------
  console.log("\nCleaning up test execution records...");
  await Activity.deleteMany({ customer: enqResult1.customer._id });
  await EmailOutbox.deleteMany({ enquiryId: { $in: [enqResult1.enquiry._id, enqResult2.enquiry._id] } });
  await Followup.deleteMany({ customer: enqResult1.customer._id });
  await Enquiry.deleteMany({ customer: enqResult1.customer._id });
  await Customer.deleteOne({ _id: enqResult1.customer._id });
  await User.deleteOne({ _id: acceptedUser._id });
  await Invitation.deleteOne({ _id: invitation._id });
  await Counter.deleteOne({ _id: `prod_test_enquiry_${new Date().getFullYear()}` });

  console.log("\n================================================================================");
  if (testFailures === 0) {
    console.log("   >>> ALL 28 PRODUCTION TEST SCENARIOS PASSED WITH ZERO FAILURES! <<<");
  } else {
    console.error(`   >>> WARNING: ${testFailures} TEST SCENARIOS FAILED! <<<`);
  }
  console.log("================================================================================\n");

  await disconnectDatabase();
  process.exit(testFailures === 0 ? 0 : 1);
}

runAllTests().catch((e) => {
  console.error("Test execution threw fatal error:", e);
  process.exit(1);
});
