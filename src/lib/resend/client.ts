import { Resend } from "resend";

let resendInstance: Resend | null = null;

/**
 * Returns a singleton instance of the official Resend client.
 * Returns null if RESEND_API_KEY is not set or set to mock.
 */
export function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey || apiKey.trim() === "" || apiKey.startsWith("re_mock") || apiKey.includes("your_resend_api_key")) {
    return null;
  }

  if (!resendInstance) {
    resendInstance = new Resend(apiKey.trim());
  }

  return resendInstance;
}

/**
 * Returns the configured default sender email address.
 * Defaults to "IT Geek <onboarding@resend.dev>" if not configured.
 */
export function getSenderEmail(): string {
  const sender = process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL;
  if (sender && sender.trim() !== "") {
    return sender.trim();
  }
  return "IT Geek <onboarding@resend.dev>";
}

/**
 * Returns the internal admin recipient email address for enquiry alerts.
 */
export function getAdminNotificationEmail(): string {
  const admin = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.RESEND_ADMIN_EMAIL;
  if (admin && admin.trim() !== "") {
    return admin.trim();
  }
  return "support@itgeek.com.au";
}

/**
 * Returns the Resend webhook signing secret.
 */
export function getResendWebhookSecret(): string | undefined {
  return process.env.RESEND_WEBHOOK_SECRET;
}
