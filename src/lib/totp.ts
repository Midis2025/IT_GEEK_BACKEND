import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { encryptSecret, decryptSecret } from "./security";

/**
 * Generate a new TOTP secret for user MFA setup
 */
export function generateTotpSecret(userEmail: string) {
  const totp = new OTPAuth.TOTP({
    issuer: "IT Geek CRM",
    label: userEmail,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: new OTPAuth.Secret({ size: 20 }),
  });

  const secretBase32 = totp.secret.base32;
  const encryptedSecret = encryptSecret(secretBase32);
  const otpauthUri = totp.toString();

  return {
    secretBase32,
    encryptedSecret,
    otpauthUri,
  };
}

/**
 * Generate a QR code Data URL from the otpauth URI
 */
export async function generateQrCodeDataUrl(otpauthUri: string): Promise<string> {
  return QRCode.toDataURL(otpauthUri, {
    width: 256,
    margin: 2,
    color: {
      dark: "#0A192F",
      light: "#FFFFFF",
    },
  });
}

/**
 * Verify a 6-digit TOTP code against an encrypted secret
 */
export function verifyTotpToken(code: string, encryptedSecret: string): boolean {
  try {
    const secretBase32 = decryptSecret(encryptedSecret);
    const totp = new OTPAuth.TOTP({
      issuer: "IT Geek CRM",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });

    // delta = null if invalid, number (e.g. 0, -1, 1) if valid
    const delta = totp.validate({
      token: code.trim(),
      window: 1, // allow +/- 1 period (30s clock drift)
    });

    return delta !== null;
  } catch (err) {
    console.error("[TOTP Verification Error]:", err);
    return false;
  }
}
