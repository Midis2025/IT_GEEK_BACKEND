import crypto from "crypto";

// Try loading native @node-rs/argon2, fallback to bcryptjs if needed
let argon2: typeof import("@node-rs/argon2") | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  argon2 = require("@node-rs/argon2");
} catch {
  console.warn("[Security] Native @node-rs/argon2 not available, using bcrypt fallback");
}

import bcrypt from "bcryptjs";

/**
 * Hash a plain password using Argon2id (default) or bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  if (argon2) {
    try {
      return await argon2.hash(password, {
        memoryCost: 19456, // 19 MiB
        timeCost: 2,
        outputLen: 32,
        parallelism: 1,
      });
    } catch (e) {
      console.warn("[Security] Argon2 hash failed, using bcrypt fallback", e);
    }
  }
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

/**
 * Verify a plain password against an Argon2id or bcrypt hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (hash.startsWith("$argon2")) {
    if (argon2) {
      try {
        return await argon2.verify(hash, password);
      } catch {
        return false;
      }
    }
    return false;
  }
  // bcrypt hash
  return bcrypt.compare(password, hash);
}

/**
 * SHA-256 hash a token for database storage
 */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Generate a cryptographically secure random token (hex)
 */
export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

/**
 * Generate 8 human-readable MFA recovery codes (e.g. "ABCD-1234")
 */
export function generateRecoveryCodes(count = 8): string[] {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // avoid ambiguous chars (0, 1, I, O)
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let code = "";
    for (let j = 0; j < 8; j++) {
      code += chars[bytes[j] % chars.length];
      if (j === 3) code += "-";
    }
    codes.push(code);
  }
  return codes;
}

/**
 * AES-256-GCM encryption for TOTP secrets
 */
export function encryptSecret(plainText: string): string {
  const keyHex = process.env.MFA_ENCRYPTION_KEY;
  if (!keyHex || keyHex.length < 32) {
    throw new Error("FATAL: MFA_ENCRYPTION_KEY must be configured (at least 32 characters)");
  }
  const key = crypto.createHash("sha256").update(keyHex).digest(); // exactly 32 bytes
  const iv = crypto.randomBytes(12); // GCM standard IV 12 bytes
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  let encrypted = cipher.update(plainText, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");

  // Format: iv:authTag:encrypted
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

/**
 * AES-256-GCM decryption for TOTP secrets
 */
export function decryptSecret(cipherPayload: string): string {
  const parts = cipherPayload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid cipher payload format");
  }
  const [ivHex, authTagHex, encryptedHex] = parts;
  const keyHex = process.env.MFA_ENCRYPTION_KEY;
  if (!keyHex) {
    throw new Error("MFA_ENCRYPTION_KEY is required for decryption");
  }
  const key = crypto.createHash("sha256").update(keyHex).digest();
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedHex, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
