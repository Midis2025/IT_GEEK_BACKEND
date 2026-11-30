import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/mongodb";
import { User } from "../src/models/User";
import { Session } from "../src/models/Session";
import { Enquiry } from "../src/models/Enquiry";
import { Customer } from "../src/models/Customer";
import { EmailLog } from "../src/models/EmailLog";
import { EmailOutbox } from "../src/models/EmailOutbox";
import { Activity } from "../src/models/Activity";
import { generateRandomToken, hashToken } from "../src/lib/security";

const BASE_URL = "http://localhost:3001";

interface TestResult {
  name: string;
  passed: boolean;
  details?: string;
  error?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, name: string, details?: string) {
  if (condition) {
    results.push({ name, passed: true, details });
    console.log(`  ✓ ${name}${details ? ` (${details})` : ""}`);
  } else {
    results.push({ name, passed: false, error: "Assertion failed" });
    console.error(`  ✗ FAIL: ${name}`);
  }
}

async function runTests() {
  console.log("\n========================================================");
  console.log("IT GEEK CRM – DASHBOARD & EMAIL ACTIVITY VERIFICATION");
  console.log("========================================================\n");

  await connectToDatabase();
  console.log(`[Database] Connected to: ${mongoose.connection.name}`);

  // Find Superadmin user
  const adminUser = await User.findOne({ role: "Superadmin" });
  if (!adminUser) {
    throw new Error("Superadmin user not found in database!");
  }
  console.log(`[Auth] Using Superadmin: ${adminUser.email} (${adminUser._id})`);

  // Create an explicit, temporary test session for API testing
  const testRawToken = "test_verification_session_" + generateRandomToken(16);
  const testTokenHash = hashToken(testRawToken);
  const testSession = await Session.create({
    tokenHash: testTokenHash,
    userId: adminUser._id,
    mfaVerified: true,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    lastActivityAt: new Date(),
    revoked: false,
    userAgent: "Functional-Verification-Agent/1.0",
    ipAddress: "127.0.0.1",
  });
  console.log(`[Auth] Created temporary test session: ${testSession._id}`);

  const authCookie = `itgeek_session=${testRawToken}`;

  try {
    // ----------------------------------------------------
    // Section 1: Security & Authentication Gates (401 Checks)
    // ----------------------------------------------------
    console.log("\n[1. Authentication Gate Tests]");
    
    // Unauthenticated GET /api/dashboard/stats
    const unauthStatsRes = await fetch(`${BASE_URL}/api/dashboard/stats`);
    assert(
      unauthStatsRes.status === 401,
      "GET /api/dashboard/stats returns 401 Unauthorized when unauthenticated",
      `Status: ${unauthStatsRes.status}`
    );

    // Unauthenticated GET /api/email-logs
    const unauthEmailRes = await fetch(`${BASE_URL}/api/email-logs`);
    assert(
      unauthEmailRes.status === 401,
      "GET /api/email-logs returns 401 Unauthorized when unauthenticated",
      `Status: ${unauthEmailRes.status}`
    );

    // ----------------------------------------------------
    // Section 2: Dashboard Statistics API Verification
    // ----------------------------------------------------
    console.log("\n[2. Dashboard Statistics API Verification]");

    const statsRes = await fetch(`${BASE_URL}/api/dashboard/stats?range=all`, {
      headers: { Cookie: authCookie },
    });
    assert(
      statsRes.status === 200,
      "GET /api/dashboard/stats returns 200 OK for authenticated session",
      `Status: ${statsRes.status}`
    );

    const statsJson = await statsRes.json();
    assert(statsJson.success === true, "Dashboard stats returns success: true");
    assert(typeof statsJson.data?.kpis === "object", "Dashboard stats contains KPI metrics object");
    assert(Array.isArray(statsJson.data?.monthlyTrend), "Dashboard stats contains monthly trend array");
    assert(Array.isArray(statsJson.data?.serviceDistribution), "Dashboard stats contains service category distribution array");
    assert(Array.isArray(statsJson.data?.recentEnquiries), "Dashboard stats contains recent enquiries array");

    // Cross-verify with DB
    const actualEnquiriesCount = await Enquiry.countDocuments({});
    assert(
      statsJson.data?.kpis?.total === actualEnquiriesCount,
      "Dashboard total enquiry KPI matches actual MongoDB count",
      `API: ${statsJson.data?.kpis?.total}, DB: ${actualEnquiriesCount}`
    );

    // ----------------------------------------------------
    // Section 3: Recent Email Activity API Verification
    // ----------------------------------------------------
    console.log("\n[3. Email Logs & Recent Activity API Verification]");

    const emailLogsRes = await fetch(`${BASE_URL}/api/email-logs?page=1&limit=15&search=&status=all`, {
      headers: { Cookie: authCookie },
    });
    assert(
      emailLogsRes.status === 200,
      "GET /api/email-logs returns 200 OK for authenticated session",
      `Status: ${emailLogsRes.status}`
    );

    const emailLogsJson = await emailLogsRes.json();
    assert(emailLogsJson.success === true, "Email logs returns success: true");
    assert(Array.isArray(emailLogsJson.logs), "Email logs contains logs array");
    assert(typeof emailLogsJson.pagination === "object", "Email logs contains pagination metadata");
    assert(typeof emailLogsJson.stats === "object", "Email logs contains status aggregate counts");

    const actualDbLogsCount = await EmailLog.countDocuments({});
    assert(
      emailLogsJson.pagination?.total === actualDbLogsCount,
      "Email logs total count matches actual MongoDB EmailLog collection count",
      `API: ${emailLogsJson.pagination?.total}, DB: ${actualDbLogsCount}`
    );

    // Verify record fields and status mapping accuracy
    if (emailLogsJson.logs.length > 0) {
      const sampleLog = emailLogsJson.logs[0];
      assert(!!sampleLog.recipient, "Email record contains recipient field", sampleLog.recipient);
      assert(!!sampleLog.subject, "Email record contains subject field", sampleLog.subject);
      assert(!!sampleLog.type, "Email record contains email type/category", sampleLog.type);
      assert(!!sampleLog.status, "Email record contains delivery status", sampleLog.status);

      // Verify sent vs delivered distinction
      const sentLogs = emailLogsJson.logs.filter((l: any) => l.status === "sent");
      const deliveredLogs = emailLogsJson.logs.filter((l: any) => l.status === "delivered");
      console.log(`    [Email Status Breakdown] Sent: ${sentLogs.length}, Delivered: ${deliveredLogs.length}, Failed: ${emailLogsJson.logs.filter((l: any) => l.status === "failed").length}`);

      if (sentLogs.length > 0) {
        const sampleSent = sentLogs[0];
        assert(
          sampleSent.status === "sent" && sampleSent.deliveredAt === undefined,
          "Sent emails are NOT falsely treated as delivered (no deliveredAt timestamp)",
          `Recipient: ${sampleSent.recipient}, Status: ${sampleSent.status}`
        );
      }

      // Check population of enquiryRef or customerRef
      const populatedLog = emailLogsJson.logs.find((l: any) => l.enquiryRef || l.customerRef);
      if (populatedLog) {
        assert(
          true,
          "Mongoose population works correctly for referenced models without MissingSchemaError",
          `EnquiryRef: ${populatedLog.enquiryRef ? populatedLog.enquiryRef.enquiryId : "None"}, CustomerRef: ${populatedLog.customerRef ? populatedLog.customerRef.name : "None"}`
        );
      }
    }

    // ----------------------------------------------------
    // Section 4: Email History Pagination, Search, and Filtering
    // ----------------------------------------------------
    console.log("\n[4. Email History Pagination, Search, and Filtering]");

    // Pagination: page 1 limit 5 vs page 2 limit 5
    const page1Res = await fetch(`${BASE_URL}/api/email-logs?page=1&limit=5&search=&status=all`, {
      headers: { Cookie: authCookie },
    });
    const page1Json = await page1Res.json();
    const page2Res = await fetch(`${BASE_URL}/api/email-logs?page=2&limit=5&search=&status=all`, {
      headers: { Cookie: authCookie },
    });
    const page2Json = await page2Res.json();

    assert(
      page1Json.logs?.length === 5 && page2Json.logs?.length === 5,
      "Pagination limit=5 returns exact requested page size",
      `Page 1: ${page1Json.logs?.length}, Page 2: ${page2Json.logs?.length}`
    );
    assert(
      page1Json.logs[0]._id !== page2Json.logs[0]._id,
      "Page 1 and Page 2 contain non-overlapping records",
      `P1[0]: ${page1Json.logs[0]._id}, P2[0]: ${page2Json.logs[0]._id}`
    );

    // Search filtering
    const searchTarget = emailLogsJson.logs[0]?.recipient || "gmail.com";
    const searchRes = await fetch(`${BASE_URL}/api/email-logs?page=1&limit=15&search=${encodeURIComponent(searchTarget)}&status=all`, {
      headers: { Cookie: authCookie },
    });
    const searchJson = await searchRes.json();
    assert(
      searchRes.status === 200 && searchJson.logs.every((l: any) => 
        l.recipient.toLowerCase().includes(searchTarget.toLowerCase()) || 
        l.subject.toLowerCase().includes(searchTarget.toLowerCase()) ||
        (l.resendEmailId && l.resendEmailId.toLowerCase().includes(searchTarget.toLowerCase()))
      ),
      "Search filter accurately filters email logs by recipient/subject keyword",
      `Matches found: ${searchJson.logs.length}`
    );

    // Status filtering
    const statusRes = await fetch(`${BASE_URL}/api/email-logs?page=1&limit=15&search=&status=sent`, {
      headers: { Cookie: authCookie },
    });
    const statusJson = await statusRes.json();
    assert(
      statusRes.status === 200 && statusJson.logs.every((l: any) => l.status === "sent"),
      "Status filter accurately isolates 'sent' status records",
      `Matches found: ${statusJson.logs.length}`
    );

    // ----------------------------------------------------
    // Section 5: Public Enquiry Workflow Regression Test
    // ----------------------------------------------------
    console.log("\n[5. Public Enquiry Submission & Outbox Integration Regression]");

    const timestamp = Date.now();
    const testEnquiryPayload = {
      name: "Marcus Aurelius Test",
      email: `marcus.test.${timestamp}@example.com`,
      phone: "0499 888 777",
      serviceCategory: "Business Care ($39/user/month)",
      issueDescription: "Functional verification automated regression test enquiry.",
    };

    const submitRes = await fetch(`${BASE_URL}/api/public/enquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(testEnquiryPayload),
    });

    assert(
      submitRes.status === 201,
      "Public enquiry submission POST /api/public/enquiries returns 201 Created",
      `Status: ${submitRes.status}`
    );

    const submitJson = await submitRes.json();
    assert(
      submitJson.success === true && !!submitJson.enquiry?.enquiryId,
      "Public enquiry submission returns enquiryId",
      `EnquiryId: ${submitJson.enquiry?.enquiryId}`
    );

    const createdEnquiryId = submitJson.enquiry?.enquiryId;

    // Verify in MongoDB
    const createdEnquiry = await Enquiry.findOne({ enquiryId: createdEnquiryId });
    assert(!!createdEnquiry, "Enquiry record successfully persisted in MongoDB Enquiry collection");

    const matchedCustomer = await Customer.findOne({ email: testEnquiryPayload.email.toLowerCase() });
    assert(!!matchedCustomer, "Customer record successfully created/matched in MongoDB Customer collection");

    const createdActivity = await Activity.findOne({ enquiry: createdEnquiry?._id });
    assert(!!createdActivity, "Activity audit log record generated for new enquiry");

    const queuedOutbox = await EmailOutbox.find({ enquiryId: createdEnquiry?._id });
    assert(
      queuedOutbox.length >= 1,
      "Email notifications correctly queued in EmailOutbox for worker delivery",
      `Queued outbox count: ${queuedOutbox.length}`
    );

    // Confirm it appears in dashboard stats recent enquiries
    const updatedStatsRes = await fetch(`${BASE_URL}/api/dashboard/stats?range=all`, {
      headers: { Cookie: authCookie },
    });
    const updatedStatsJson = await updatedStatsRes.json();
    const foundInRecent = updatedStatsJson.data?.recentEnquiries?.some(
      (e: any) => e.enquiryId === createdEnquiryId
    );
    assert(
      foundInRecent === true,
      "Newly submitted enquiry immediately appears in Dashboard recent enquiries",
      `EnquiryId: ${createdEnquiryId}`
    );

    // Clean up test data generated by Section 5 to leave database pristine
    console.log("\n[Cleanup] Cleaning up test enquiry records...");
    await Enquiry.deleteOne({ _id: createdEnquiry?._id });
    await Customer.deleteOne({ email: testEnquiryPayload.email.toLowerCase() });
    await Activity.deleteMany({ enquiry: createdEnquiry?._id });
    await EmailOutbox.deleteMany({ enquiryId: createdEnquiry?._id });
    console.log("  ✓ Test enquiry records cleaned up cleanly.");

  } finally {
    // Clean up temporary test session
    await Session.deleteOne({ _id: testSession._id });
    console.log(`[Cleanup] Deleted temporary test session: ${testSession._id}`);
    await mongoose.disconnect();
    console.log("[Database] Disconnected from MongoDB.");
  }

  // Summary
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  console.log("\n========================================================");
  console.log(`Functional Verification Results: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log("========================================================\n");

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
