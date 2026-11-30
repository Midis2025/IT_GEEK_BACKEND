import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import { NextRequest } from "next/server";
import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { User } from "../src/models/User";
import { Session } from "../src/models/Session";
import { Invitation } from "../src/models/Invitation";
import { EmailOutbox } from "../src/models/EmailOutbox";
import { requireAuth } from "../src/lib/auth";
import { hashPassword, generateRandomToken, hashToken } from "../src/lib/security";
import { POST as workerPost } from "../src/app/api/email-logs/worker/route";
import { POST as invitationsPost } from "../src/app/api/invitations/route";
import { POST as acceptInvitationPost } from "../src/app/api/auth/invitation/route";

let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    passedCount++;
    console.log(`  ✓ ${testName}`);
  } else {
    failedCount++;
    console.error(`  ✗ FAILED: ${testName}${detail ? ` (${detail})` : ""}`);
  }
}

async function runRegressionSuite() {
  console.log("\n========================================================");
  console.log("IT GEEK CRM – PHASE 1 CRITICAL SECURITY REGRESSION SUITE");
  console.log("========================================================\n");

  await connectToDatabase();

  const originalCronSecret = process.env.CRON_SECRET;
  const testCronSecret = "test_cron_secret_secure_token_123456789";
  process.env.CRON_SECRET = testCronSecret;

  const testUserIds: any[] = [];
  const testSessionIds: any[] = [];
  const testInvitationIds: any[] = [];
  const testOutboxIds: any[] = [];

  try {
    // ---------------------------------------------------------
    // SUITE 1: VULN-01 Email Outbox Worker Protection
    // ---------------------------------------------------------
    console.log("[Test Suite 1: VULN-01 Email Outbox Worker Security]");

    // Test 1.1: Unauthenticated request (no Authorization header) returns 401
    {
      const req = new NextRequest("http://localhost:3001/api/email-logs/worker", {
        method: "POST",
      });
      const res = await workerPost(req);
      const data = await res.json();
      assert(
        res.status === 401 && data.error?.includes("Authorization Bearer token required"),
        "Unauthenticated worker request returns 401"
      );
    }

    // Test 1.2: Invalid worker secret returns 401
    {
      const req = new NextRequest("http://localhost:3001/api/email-logs/worker", {
        method: "POST",
        headers: { authorization: "Bearer wrong_secret_token_abc" },
      });
      const res = await workerPost(req);
      const data = await res.json();
      assert(
        res.status === 401 && data.error?.includes("Invalid worker authorization token"),
        "Invalid worker secret returns 401"
      );
    }

    // Test 1.3: Missing CRON_SECRET on server fails closed (401)
    {
      delete process.env.CRON_SECRET;
      const req = new NextRequest("http://localhost:3001/api/email-logs/worker", {
        method: "POST",
        headers: { authorization: `Bearer ${testCronSecret}` },
      });
      const res = await workerPost(req);
      const data = await res.json();
      assert(
        res.status === 401 && data.error?.includes("Worker authorization is not configured"),
        "Missing CRON_SECRET fails closed (401)"
      );
      process.env.CRON_SECRET = testCronSecret;
    }

    // Test 1.4: Valid CRON_SECRET allows authorized processing (200 OK)
    {
      const req = new NextRequest("http://localhost:3001/api/email-logs/worker", {
        method: "POST",
        headers: { authorization: `Bearer ${testCronSecret}` },
      });
      const res = await workerPost(req);
      const data = await res.json();
      assert(
        res.status === 200 && data.success === true,
        "Valid worker secret allows authorized processing (200 OK)"
      );
    }

    // ---------------------------------------------------------
    // SUITE 2: VULN-02 Secure Employee Invitations
    // ---------------------------------------------------------
    console.log("\n[Test Suite 2: VULN-02 Secure Employee Invitations]");

    // Setup: Create test Admin
    const testAdmin = await User.create({
      name: "Security Test Admin",
      email: `test_admin_${Date.now()}@itgeek.com.au`,
      passwordHash: await hashPassword("AdminPassword123!#"),
      role: "Admin",
      isActive: true,
      mfaEnabled: true,
    });
    testUserIds.push(testAdmin._id);

    // Retrieve existing Superadmin or create if not present
    let testSuperadmin = await User.findOne({ role: "Superadmin" });
    if (!testSuperadmin) {
      testSuperadmin = await User.create({
        name: "Security Test Superadmin",
        email: `test_superadmin_${Date.now()}@itgeek.com.au`,
        passwordHash: await hashPassword("SuperPassword123!#"),
        role: "Superadmin",
        isActive: true,
        mfaEnabled: true,
      });
      testUserIds.push(testSuperadmin._id);
    }

    // Create session for Admin with mfaVerified: true
    const adminToken = generateRandomToken(32);
    const adminSession = await Session.create({
      tokenHash: hashToken(adminToken),
      userId: testAdmin._id,
      expiresAt: new Date(Date.now() + 3600 * 1000),
      mfaVerified: true,
      revoked: false,
    });
    testSessionIds.push(adminSession._id);

    // Create session for Superadmin with mfaVerified: true
    const superadminToken = generateRandomToken(32);
    const superadminSession = await Session.create({
      tokenHash: hashToken(superadminToken),
      userId: testSuperadmin._id,
      expiresAt: new Date(Date.now() + 3600 * 1000),
      mfaVerified: true,
      revoked: false,
    });
    testSessionIds.push(superadminSession._id);

    // Test 2.1: Admin cannot invite a Superadmin (403 Forbidden)
    {
      const req = new NextRequest("http://localhost:3001/api/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `itgeek_session=${adminToken}`,
        },
        body: JSON.stringify({
          email: `escalation_${Date.now()}@itgeek.com.au`,
          role: "Superadmin",
        }),
      });
      const res = await invitationsPost(req);
      const data = await res.json();
      assert(
        res.status === 403 && data.error?.includes("Only Superadmins can assign or invite Superadmin accounts"),
        "Admin cannot invite a Superadmin (403 Forbidden)"
      );
    }

    // Test 2.2: Superadmin can invite an authorized employee (200 OK)
    let createdPlainTokenForAcceptance = "";
    const inviteeEmail = `new_tech_${Date.now()}@itgeek.com.au`;
    {
      const req = new NextRequest("http://localhost:3001/api/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `itgeek_session=${superadminToken}`,
        },
        body: JSON.stringify({
          email: inviteeEmail,
          role: "Support Agent",
          permissions: ["enquiries.view", "enquiries.update"],
        }),
      });
      const res = await invitationsPost(req);
      const data = await res.json();

      assert(
        res.status === 200 && data.success === true,
        "Superadmin can invite an authorized employee (200 OK)"
      );

      // Test 2.3: Invitation response NEVER includes raw token or invitationLink
      assert(
        data.invitation &&
          !("invitationLink" in data.invitation) &&
          !("token" in data.invitation) &&
          !("tokenHash" in data.invitation),
        "Invitation response never includes a raw token or activation link"
      );

      if (data.invitation?.id) {
        testInvitationIds.push(data.invitation.id);
      }

      // Test 2.4: Invitation email is still queued correctly in Outbox
      const outboxEntry = await EmailOutbox.findOne({ recipient: inviteeEmail });
      assert(
        !!outboxEntry && outboxEntry.type === "employee_invitation" && outboxEntry.status === "queued",
        "Invitation email is still queued correctly in Outbox"
      );
      if (outboxEntry) {
        testOutboxIds.push(outboxEntry._id);
        const match = outboxEntry.html.match(/token=([a-f0-9]{64})/);
        if (match) {
          createdPlainTokenForAcceptance = match[1];
        }
      }
    }

    // Test 2.5: Invitation acceptance activates user securely
    if (createdPlainTokenForAcceptance) {
      const acceptReq = new NextRequest("http://localhost:3001/api/auth/invitation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: createdPlainTokenForAcceptance,
          name: "Newly Activated Agent",
          password: "SecurePassword123!#",
        }),
      });
      const acceptRes = await acceptInvitationPost(acceptReq);
      const acceptData = await acceptRes.json();

      assert(
        acceptRes.status === 200 && acceptData.success === true,
        "Existing invitation acceptance works"
      );

      const activatedUser = await User.findOne({ email: inviteeEmail });
      assert(
        !!activatedUser && activatedUser.isActive === true && activatedUser.role === "Support Agent",
        "Activated user account exists with designated role"
      );
      if (activatedUser) testUserIds.push(activatedUser._id);

      // Test 2.6: Atomic single-use enforcement: re-using the same token fails
      const duplicateReq = new NextRequest("http://localhost:3001/api/auth/invitation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: createdPlainTokenForAcceptance,
          name: "Attempted Reuse",
          password: "SecurePassword123!#",
        }),
      });
      const dupRes = await acceptInvitationPost(duplicateReq);
      const dupData = await dupRes.json();
      assert(
        dupRes.status === 400 && dupData.error?.includes("invalid, expired, or has already been accepted"),
        "Re-using an accepted invitation token is strictly rejected (single-use enforced)"
      );
    }

    // ---------------------------------------------------------
    // SUITE 3: VULN-03 Universal MFA Enforcement
    // ---------------------------------------------------------
    console.log("\n[Test Suite 3: VULN-03 Universal MFA Enforcement]");

    const testManager = await User.create({
      name: "MFA Manager",
      email: `mfa_manager_${Date.now()}@itgeek.com.au`,
      passwordHash: await hashPassword("ManagerPassword123!#"),
      role: "Support Manager",
      isActive: true,
      mfaEnabled: true,
    });
    testUserIds.push(testManager._id);

    const testAgent = await User.create({
      name: "MFA Agent",
      email: `mfa_agent_${Date.now()}@itgeek.com.au`,
      passwordHash: await hashPassword("AgentPassword123!#"),
      role: "Support Agent",
      isActive: true,
      mfaEnabled: true,
    });
    testUserIds.push(testAgent._id);

    // Test 3.1: MFA-enabled Admin with mfaVerified: false cannot bypass MFA
    {
      const unverifiedAdminToken = generateRandomToken(32);
      const s = await Session.create({
        tokenHash: hashToken(unverifiedAdminToken),
        userId: testAdmin._id,
        expiresAt: new Date(Date.now() + 3600 * 1000),
        mfaVerified: false,
        revoked: false,
      });
      testSessionIds.push(s._id);

      let threwMfaRequired = false;
      try {
        await requireAuth("enquiries.view", unverifiedAdminToken);
      } catch (err: any) {
        threwMfaRequired = err.message?.startsWith("MFA_REQUIRED");
      }

      assert(
        threwMfaRequired,
        "MFA-enabled Admin cannot access protected endpoints without verification (MFA_REQUIRED)"
      );
    }

    // Test 3.2: MFA-enabled Support Manager with mfaVerified: false cannot bypass MFA
    {
      const unverifiedManagerToken = generateRandomToken(32);
      const s = await Session.create({
        tokenHash: hashToken(unverifiedManagerToken),
        userId: testManager._id,
        expiresAt: new Date(Date.now() + 3600 * 1000),
        mfaVerified: false,
        revoked: false,
      });
      testSessionIds.push(s._id);

      let threwMfaRequired = false;
      try {
        await requireAuth("enquiries.view", unverifiedManagerToken);
      } catch (err: any) {
        threwMfaRequired = err.message?.startsWith("MFA_REQUIRED");
      }

      assert(
        threwMfaRequired,
        "MFA-enabled Support Manager cannot bypass MFA"
      );
    }

    // Test 3.3: MFA-enabled Support Agent with mfaVerified: false cannot bypass MFA
    {
      const unverifiedAgentToken = generateRandomToken(32);
      const s = await Session.create({
        tokenHash: hashToken(unverifiedAgentToken),
        userId: testAgent._id,
        expiresAt: new Date(Date.now() + 3600 * 1000),
        mfaVerified: false,
        revoked: false,
      });
      testSessionIds.push(s._id);

      let threwMfaRequired = false;
      try {
        await requireAuth("enquiries.view", unverifiedAgentToken);
      } catch (err: any) {
        threwMfaRequired = err.message?.startsWith("MFA_REQUIRED");
      }

      assert(
        threwMfaRequired,
        "MFA-enabled Support Agent cannot bypass MFA"
      );
    }

    // Test 3.4: Superadmin with mfaVerified: false remains strictly protected by MFA
    {
      const unverifiedSuperadminToken = generateRandomToken(32);
      const s = await Session.create({
        tokenHash: hashToken(unverifiedSuperadminToken),
        userId: testSuperadmin._id,
        expiresAt: new Date(Date.now() + 3600 * 1000),
        mfaVerified: false,
        revoked: false,
      });
      testSessionIds.push(s._id);

      let threwMfaRequired = false;
      try {
        await requireAuth("settings.manage", unverifiedSuperadminToken);
      } catch (err: any) {
        threwMfaRequired = err.message?.startsWith("MFA_REQUIRED");
      }

      assert(
        threwMfaRequired,
        "Superadmin remains protected by MFA"
      );
    }

    // Test 3.5: Verified MFA session (mfaVerified: true) can access permitted endpoints
    {
      const verifiedAdminToken = generateRandomToken(32);
      const s = await Session.create({
        tokenHash: hashToken(verifiedAdminToken),
        userId: testAdmin._id,
        expiresAt: new Date(Date.now() + 3600 * 1000),
        mfaVerified: true,
        revoked: false,
      });
      testSessionIds.push(s._id);

      let authCtx: any = null;
      try {
        authCtx = await requireAuth("enquiries.view", verifiedAdminToken);
      } catch (err: any) {
        authCtx = null;
      }

      assert(
        authCtx !== null && authCtx.mfaVerified === true && authCtx.user.email === testAdmin.email,
        "Verified MFA sessions can access permitted endpoints"
      );
    }

    // Test 3.6: Non-MFA user (mfaEnabled: false and non-superadmin) can access without MFA
    {
      const nonMfaAgent = await User.create({
        name: "Standard Non-MFA Agent",
        email: `standard_agent_${Date.now()}@itgeek.com.au`,
        passwordHash: await hashPassword("StandardPassword123!#"),
        role: "Support Agent",
        isActive: true,
        mfaEnabled: false,
      });
      testUserIds.push(nonMfaAgent._id);

      const nonMfaToken = generateRandomToken(32);
      const s = await Session.create({
        tokenHash: hashToken(nonMfaToken),
        userId: nonMfaAgent._id,
        expiresAt: new Date(Date.now() + 3600 * 1000),
        mfaVerified: false,
        revoked: false,
      });
      testSessionIds.push(s._id);

      let nonMfaAuthCtx: any = null;
      try {
        nonMfaAuthCtx = await requireAuth("enquiries.view", nonMfaToken);
      } catch (err: any) {
        nonMfaAuthCtx = null;
      }

      assert(
        nonMfaAuthCtx !== null && nonMfaAuthCtx.user.email === nonMfaAgent.email,
        "Non-MFA user account is not blocked by MFA requirement"
      );
    }
  } finally {
    // Clean up test records
    if (testSessionIds.length > 0) {
      await Session.deleteMany({ _id: { $in: testSessionIds } });
    }
    if (testUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: testUserIds } });
    }
    if (testInvitationIds.length > 0) {
      await Invitation.deleteMany({ _id: { $in: testInvitationIds } });
    }
    if (testOutboxIds.length > 0) {
      await EmailOutbox.deleteMany({ _id: { $in: testOutboxIds } });
    }

    // Restore original CRON_SECRET
    if (originalCronSecret) {
      process.env.CRON_SECRET = originalCronSecret;
    } else {
      delete process.env.CRON_SECRET;
    }

    await disconnectDatabase();
  }

  console.log("\n========================================================");
  console.log(`Phase 1 Regression Results: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log("========================================================\n");

  if (failedCount > 0) {
    process.exit(1);
  }
}

runRegressionSuite().catch((err) => {
  console.error("Test Suite Unhandled Exception:", err);
  process.exit(1);
});
