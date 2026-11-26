import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import * as OTPAuth from "otpauth";
import { connectToDatabase, disconnectDatabase } from "../src/lib/mongodb";
import { User } from "../src/models/User";
import { Session } from "../src/models/Session";
import {
  hashPassword,
  verifyPassword,
  decryptSecret,
  hashToken,
} from "../src/lib/security";
import { verifyTotpToken } from "../src/lib/totp";
import { userHasPermission } from "../src/lib/auth";

async function run() {
  console.log("=== Testing Phase 3 Auth, Sessions, Argon2id & TOTP MFA ===");
  try {
    await connectToDatabase();

    // 1. Test Argon2id / bcrypt hashing & verification
    const testPassword = "SuperSecurePassword123!#";
    const hash = await hashPassword(testPassword);
    console.log(`Password hashed successfully. Hash prefix: ${hash.substring(0, 15)}...`);

    const isValid = await verifyPassword(testPassword, hash);
    const isInvalid = await verifyPassword("WrongPassword123!", hash);
    if (!isValid || isInvalid) {
      throw new Error("Password verification failed!");
    }
    console.log("Password hash & verification test: PASSED");

    // 2. Test TOTP MFA Token Generation and Verification
    const testEmail = "test_totp_user@itgeek.com.au";
    const { generateTotpSecret } = await import("../src/lib/totp");
    const { secretBase32, encryptedSecret } = generateTotpSecret(testEmail);

    // Decrypt secret and compute token using otpauth library
    const decrypted = decryptSecret(encryptedSecret);
    if (decrypted !== secretBase32) {
      throw new Error("AES-256-GCM encryption/decryption mismatch!");
    }
    console.log("AES-256-GCM Secret Encryption: PASSED");

    const totp = new OTPAuth.TOTP({
      issuer: "IT Geek CRM",
      label: testEmail,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });
    const currentCode = totp.generate();
    console.log(`Generated TOTP code: ${currentCode}`);

    const verified = verifyTotpToken(currentCode, encryptedSecret);
    const badVerified = verifyTotpToken("000000", encryptedSecret);
    if (!verified || badVerified) {
      throw new Error("TOTP verification test failed!");
    }
    console.log("TOTP code verification test: PASSED");

    // 3. Test RBAC Permission checking
    const superadminHasAll = userHasPermission("Superadmin", [], "settings.manage");
    const agentHasReports = userHasPermission("Support Agent", [], "reports.view");
    const agentHasEnquiries = userHasPermission("Support Agent", [], "enquiries.view");

    if (!superadminHasAll || agentHasReports || !agentHasEnquiries) {
      throw new Error(`RBAC check mismatch: superadmin=${superadminHasAll}, agentReports=${agentHasReports}, agentEnquiries=${agentHasEnquiries}`);
    }
    console.log("RBAC permission checks test: PASSED");

    console.log("=== Phase 3 Validation: ALL TESTS PASSED ===");
  } catch (err) {
    console.error("Phase 3 test FAILED:", err);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
}

run();
