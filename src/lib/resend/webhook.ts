import crypto from "crypto";
import { ResendWebhookPayload } from "./email-types";

export interface VerifyWebhookHeaders {
  id?: string | null;
  timestamp?: string | null;
  signature?: string | null;
}

export interface VerifyWebhookOptions {
  payload: string;
  headers: VerifyWebhookHeaders;
  secret: string;
  toleranceSeconds?: number;
}

export class WebhookVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookVerificationError";
  }
}

/**
 * Verifies the Svix / Resend HMAC-SHA256 webhook signature.
 * Uses timingSafeEqual and enforces a 5-minute replay-attack tolerance window.
 */
export function verifyResendWebhook(options: VerifyWebhookOptions): ResendWebhookPayload {
  const { payload, headers, secret, toleranceSeconds = 300 } = options;

  if (!secret) {
    throw new WebhookVerificationError("Missing RESEND_WEBHOOK_SECRET");
  }

  const { id: svixId, timestamp: svixTimestamp, signature: svixSignature } = headers;

  if (!svixId || !svixTimestamp || !svixSignature) {
    throw new WebhookVerificationError(
      "Missing required Svix webhook headers: svix-id, svix-timestamp, or svix-signature"
    );
  }

  // Validate timestamp freshness (prevent replay attacks)
  const timestampNum = parseInt(svixTimestamp, 10);
  if (isNaN(timestampNum)) {
    throw new WebhookVerificationError("Invalid svix-timestamp format");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestampNum) > toleranceSeconds) {
    throw new WebhookVerificationError(
      `Webhook timestamp outside tolerance window (${toleranceSeconds}s)`
    );
  }

  // Decode secret key
  const secretKey = secret.startsWith("whsec_")
    ? Buffer.from(secret.replace("whsec_", ""), "base64")
    : Buffer.from(secret, "utf-8");

  // Compute expected HMAC SHA-256
  const signedPayload = `${svixId}.${svixTimestamp}.${payload}`;
  const expectedSignature = crypto
    .createHmac("sha256", secretKey)
    .update(signedPayload)
    .digest("base64");

  const expectedBuffer = Buffer.from(expectedSignature, "utf-8");

  // Extract signature versions (e.g. "v1,signature1 v1,signature2")
  const signatures = svixSignature
    .split(" ")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.startsWith("v1,") ? s.substring(3) : s));

  let matched = false;
  for (const sig of signatures) {
    const sigBuffer = Buffer.from(sig, "utf-8");
    if (
      sigBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
      matched = true;
      break;
    }
  }

  if (!matched) {
    throw new WebhookVerificationError("Invalid webhook signature");
  }

  try {
    return JSON.parse(payload) as ResendWebhookPayload;
  } catch {
    throw new WebhookVerificationError("Malformed JSON webhook payload");
  }
}
