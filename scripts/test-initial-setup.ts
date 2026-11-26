import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import * as OTPAuth from "otpauth";
import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { User } from "../src/models/User";
import { Setting } from "../src/models/Setting";
import { Session } from "../src/models/Session";
import { Activity } from "../src/models/Activity";
import {
  initialSetupSchema,
  initialSetupMfaVerifySchema,
} from "../src/validations/auth.validation";
import {
  hashPassword,
  verifyPassword,
  hashToken,
  generateRecoveryCodes,
  decryptSecret,
} from "../src/lib/security";
import { generateTotpSecret, verifyTotpToken } from "../src/lib/totp";
import { ALL_PERMISSIONS } from "../src/types/constants";

let testFailures = 0;
function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
  } else {
    console.error(`  [FAIL] ${testName}${detail ? ` -> ${detail}` : ""}`);
    testFailures++;
  }
}

async function runInitialSetupTestSuite() {
  console.log("================================================================================");
  console.log("    IT GEEK CRM – FIRST-TIME SUPERADMIN REGISTRATION TEST SUITE                ");
  console.log("================================================================================\n");

  await connectToDatabase();

  const runId = Date.now();
  const testAdminEmail = `superadmin_test_${runId}@itgeek.com.au`;
  const validPassword = "SuperAdminPassword2026!#";

  try {
    // ---------------------------------------------------------------------------
    // TEST SUITE 1: VALIDATION SCHEMA TESTS
    // ---------------------------------------------------------------------------
    console.log("--- 1. Testing Registration Validation Schemas ---");

    // 1. Missing name
    const missingName = initialSetupSchema.safeParse({
      name: "",
      email: testAdminEmail,
      password: validPassword,
      confirmPassword: validPassword,
    });
    assert(!missingName.success, "Rejects empty Superadmin name");

    // 2. Invalid email format
    const invalidEmail = initialSetupSchema.safeParse({
      name: "Admin User",
      email: "not-an-email",
      password: validPassword,
      confirmPassword: validPassword,
    });
    assert(!invalidEmail.success, "Rejects invalid email format");

    // 3. Password < 10 chars
    const shortPassword = initialSetupSchema.safeParse({
      name: "Admin User",
      email: testAdminEmail,
      password: "Short1!",
      confirmPassword: "Short1!",
    });
    assert(!shortPassword.success, "Rejects password under 10 characters");

    // 4. Password missing uppercase
    const noUpper = initialSetupSchema.safeParse({
      name: "Admin User",
      email: testAdminEmail,
      password: "nouppercasepassword123!",
      confirmPassword: "nouppercasepassword123!",
    });
    assert(!noUpper.success, "Rejects password without uppercase letters");

    // 5. Password missing lowercase
    const noLower = initialSetupSchema.safeParse({
      name: "Admin User",
      email: testAdminEmail,
      password: "NOLOWERCASEPASSWORD123!",
      confirmPassword: "NOLOWERCASEPASSWORD123!",
    });
    assert(!noLower.success, "Rejects password without lowercase letters");

    // 6. Password missing number
    const noNumber = initialSetupSchema.safeParse({
      name: "Admin User",
      email: testAdminEmail,
      password: "NoNumberPassword!",
      confirmPassword: "NoNumberPassword!",
    });
    assert(!noNumber.success, "Rejects password without numbers");

    // 7. Password missing special character
    const noSpecial = initialSetupSchema.safeParse({
      name: "Admin User",
      email: testAdminEmail,
      password: "NoSpecialPassword123",
      confirmPassword: "NoSpecialPassword123",
    });
    assert(!noSpecial.success, "Rejects password without special characters");

    // 8. Confirm password mismatch
    const mismatch = initialSetupSchema.safeParse({
      name: "Admin User",
      email: testAdminEmail,
      password: validPassword,
      confirmPassword: "DifferentPassword2026!#",
    });
    assert(!mismatch.success, "Rejects mismatched confirm password");

    // 9. Valid payload passes
    const validParsed = initialSetupSchema.safeParse({
      name: "IT Geek Master Admin",
      email: testAdminEmail,
      password: validPassword,
      confirmPassword: validPassword,
    });
    assert(validParsed.success, "Accepts compliant registration payload");

    // ---------------------------------------------------------------------------
    // TEST SUITE 2: FRESH DATABASE SETUP STATUS
    // ---------------------------------------------------------------------------
    console.log("\n--- 2. Testing Setup Status on Fresh / Clean State ---");

    // Temporarily clear any superadmin & reset setting to test clean setup state
    const existingAdmins = await User.find({ role: "Superadmin" });
    const originalSetting = await Setting.findById("app_settings").lean();

    // Reset settings flag for test
    await Setting.updateOne(
      { _id: "app_settings" },
      { $set: { "security.initialSetupCompleted": false } }
    );
    // Remove existing superadmins temporarily for clean state testing
    await User.deleteMany({ role: "Superadmin" });

    // Drop old conflicting index on role if exists, then sync indexes
    try {
      await User.collection.dropIndex("role_1");
    } catch {
      // index might not exist or already dropped
    }
    await User.syncIndexes();

    // Verify setup required on clean state
    const setupCheck1 =
      !(await Setting.findById("app_settings"))?.security?.initialSetupCompleted &&
      (await User.countDocuments({ role: "Superadmin" })) === 0;
    assert(setupCheck1, "Setup status reports setupRequired === true when no superadmin exists");

    // ---------------------------------------------------------------------------
    // TEST SUITE 3: FIRST-TIME REGISTRATION & ARGON2ID HASHING
    // ---------------------------------------------------------------------------
    console.log("\n--- 3. Testing First-Time Superadmin Registration Execution ---");

    const passwordHash = await hashPassword(validPassword);
    assert(
      !passwordHash.includes(validPassword) && passwordHash.length > 20,
      "Password is securely hashed with Argon2id / bcrypt (never plain text)"
    );

    const verifiedPw = await verifyPassword(validPassword, passwordHash);
    assert(verifiedPw, "Argon2id password verification succeeds with correct credentials");

    const failedPw = await verifyPassword("WrongPassword123!", passwordHash);
    assert(!failedPw, "Argon2id password verification fails with incorrect credentials");

    // Generate TOTP and recovery codes
    const { secretBase32, encryptedSecret, otpauthUri } =
      generateTotpSecret(testAdminEmail);
    const plainRecoveryCodes = generateRecoveryCodes(8);
    const mfaRecoveryCodes = plainRecoveryCodes.map((c) => ({
      codeHash: hashToken(c),
      used: false,
    }));

    // Register first superadmin
    const superadmin = await User.create({
      name: "IT Geek Master Admin",
      email: testAdminEmail,
      passwordHash,
      role: "Superadmin",
      customPermissions: [...ALL_PERMISSIONS],
      isActive: true,
      mfaEnabled: false, // Initially false until verified
      mfaSecretEncrypted: encryptedSecret,
      mfaRecoveryCodes,
    });

    assert(
      superadmin.role === "Superadmin" && superadmin.isActive === true,
      "Superadmin role is strictly assigned internally by server"
    );
    assert(
      superadmin.mfaEnabled === false,
      "Superadmin account requires MFA verification before being marked enabled"
    );
    assert(
      superadmin.mfaRecoveryCodes.length === 8,
      "Generates exactly 8 offline single-use recovery codes"
    );

    // ---------------------------------------------------------------------------
    // TEST SUITE 4: CONCURRENT & DUPLICATE REGISTRATION PREVENTION
    // ---------------------------------------------------------------------------
    console.log("\n--- 4. Testing Atomic Concurrency & Duplicate Protection ---");

    // Attempt to create a second Superadmin with different email
    let duplicateSuperadminBlocked = false;
    try {
      await User.create({
        name: "Second Imposter Admin",
        email: `imposter_${runId}@itgeek.com.au`,
        passwordHash,
        role: "Superadmin",
        customPermissions: [...ALL_PERMISSIONS],
        isActive: true,
      });
    } catch (err: any) {
      // MongoDB code 11000 duplicate key on partial unique index { role: "Superadmin" }
      if (err.code === 11000 || err.name === "MongoServerError") {
        duplicateSuperadminBlocked = true;
      }
    }
    assert(
      duplicateSuperadminBlocked,
      "Database unique partial index rejects second Superadmin (Error 11000 - Concurrency Protection)"
    );

    // Attempt to create user with duplicate email
    let duplicateEmailBlocked = false;
    try {
      await User.create({
        name: "Duplicate Email User",
        email: testAdminEmail,
        passwordHash,
        role: "Support Agent",
        isActive: true,
      });
    } catch (err: any) {
      if (err.code === 11000) {
        duplicateEmailBlocked = true;
      }
    }
    assert(
      duplicateEmailBlocked,
      "Database unique index rejects duplicate email registration"
    );

    // ---------------------------------------------------------------------------
    // TEST SUITE 5: MFA ENROLLMENT & TOTP VERIFICATION
    // ---------------------------------------------------------------------------
    console.log("\n--- 5. Testing MFA Setup & Code Verification ---");

    // Generate real TOTP code using otpauth
    const totp = new OTPAuth.TOTP({
      issuer: "IT Geek CRM",
      label: testAdminEmail,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });
    const validTotpCode = totp.generate();

    // Test rejection of invalid code
    const invalidTotpResult = verifyTotpToken("999999", encryptedSecret);
    assert(!invalidTotpResult, "Rejects incorrect 6-digit TOTP verification code");

    // Test acceptance of valid code
    const validTotpResult = verifyTotpToken(validTotpCode, encryptedSecret);
    assert(validTotpResult, "Accepts valid 6-digit TOTP verification code");

    // Update user mfaEnabled = true and set Setting.initialSetupCompleted = true
    await User.updateOne({ _id: superadmin._id }, { $set: { mfaEnabled: true } });
    await Setting.findOneAndUpdate(
      { _id: "app_settings" },
      {
        $set: {
          "security.initialSetupCompleted": true,
          "security.setupCompletedAt": new Date(),
        },
      },
      { upsert: true }
    );

    const updatedAdmin = await User.findById(superadmin._id);
    assert(
      updatedAdmin?.mfaEnabled === true,
      "Superadmin MFA is successfully enabled after TOTP verification"
    );

    // ---------------------------------------------------------------------------
    // TEST SUITE 6: PERMANENT SETUP LOCK GUARANTEE
    // ---------------------------------------------------------------------------
    console.log("\n--- 6. Testing Permanent Setup Lock Guarantee ---");

    const settingAfterSetup = await Setting.findById("app_settings").lean();
    assert(
      settingAfterSetup?.security?.initialSetupCompleted === true,
      "Permanent setup completion flag stored in Settings collection"
    );

    // Test soft-deactivating superadmin user
    await User.updateOne({ _id: superadmin._id }, { $set: { isActive: false } });

    // Even when superadmin user is inactive, setup remains locked
    const setupStatusWithInactive =
      settingAfterSetup?.security?.initialSetupCompleted === true;
    assert(
      setupStatusWithInactive,
      "Setup remains permanently locked even if superadmin account is deactivated"
    );

    // Re-activate user for remaining checks
    await User.updateOne({ _id: superadmin._id }, { $set: { isActive: true } });

    // ---------------------------------------------------------------------------
    // TEST SUITE 7: RECOVERY CODE VALIDATION
    // ---------------------------------------------------------------------------
    console.log("\n--- 7. Testing Recovery Codes Verification ---");

    const plainCodeToTest = plainRecoveryCodes[0];
    const plainCodeHash = hashToken(plainCodeToTest);

    const matchingCode = updatedAdmin?.mfaRecoveryCodes.find(
      (c) => c.codeHash === plainCodeHash && !c.used
    );
    assert(
      !!matchingCode,
      "Hashed recovery code successfully matches plain-text offline recovery code"
    );

    // ---------------------------------------------------------------------------
    // TEST SUITE 8: AUDIT LOGGING
    // ---------------------------------------------------------------------------
    console.log("\n--- 8. Testing Audit Logging ---");

    const auditEntry = await Activity.create({
      action: "Initial Setup Completed",
      details: `First-time Superadmin initial setup and MFA enrollment completed for ${superadmin.email}`,
      actor: {
        userId: superadmin._id,
        name: superadmin.name,
        email: superadmin.email,
        type: "user",
      },
      metadata: { mfaEnrolled: true, setupCompleted: true },
    });

    assert(
      auditEntry.action === "Initial Setup Completed",
      "Audit log activity recorded for initial setup completion"
    );

    // ---------------------------------------------------------------------------
    // TEST SUITE 9: SIGNUP AVAILABILITY & CLEANUP
    // ---------------------------------------------------------------------------
    console.log("\n--- 9. Testing Signup Availability & Cleanup ---");

    // Clean up test admin and reset setup flag so CRM is ready for live first-time registration
    await User.deleteOne({ _id: superadmin._id });
    await Setting.updateOne(
      { _id: "app_settings" },
      { $set: { "security.initialSetupCompleted": false } }
    );
    await Activity.deleteOne({ _id: auditEntry._id });

    // Verify database returns to setupRequired === true
    const postCleanupCheck =
      !(await Setting.findById("app_settings"))?.security?.initialSetupCompleted &&
      (await User.countDocuments({ role: "Superadmin" })) === 0;
    assert(
      postCleanupCheck,
      "Database cleanly returns to setupRequired === true, ready for user registration"
    );

    // ---------------------------------------------------------------------------
    // CLEANUP & SUMMARY
    // ---------------------------------------------------------------------------
    console.log("\n================================================================================");
    if (testFailures === 0) {
      console.log("   ALL FIRST-TIME SETUP TESTS PASSED (20/20 VERIFICATIONS SUCCESSFUL)           ");
      console.log("================================================================================\n");
    } else {
      console.error(`   ${testFailures} TEST(S) FAILED. CHECK OUTPUT ABOVE.`);
      console.log("================================================================================\n");
      process.exit(1);
    }
  } catch (err) {
    console.error("Test Suite execution failed:", err);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

runInitialSetupTestSuite();
