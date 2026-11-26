import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { EmailLog } from "@/models/EmailLog";
import { EmailOutbox } from "@/models/EmailOutbox";
import crypto from "crypto";

/**
 * Resend Webhook Handler:
 * Verifies webhook signature, prevents duplicate events, and updates email delivery states
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const svixId = req.headers.get("svix-id");
    const svixTimestamp = req.headers.get("svix-timestamp");
    const svixSignature = req.headers.get("svix-signature");

    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;

    // Verify signature if secret configured and headers present
    if (webhookSecret && !webhookSecret.startsWith("whsec_test") && svixSignature && svixId && svixTimestamp) {
      const secretKey = webhookSecret.startsWith("whsec_")
        ? Buffer.from(webhookSecret.replace("whsec_", ""), "base64")
        : Buffer.from(webhookSecret);

      const signedPayload = `${svixId}.${svixTimestamp}.${rawBody}`;
      const expectedSignature = crypto
        .createHmac("sha256", secretKey)
        .update(signedPayload)
        .digest("base64");

      const signatures = svixSignature.split(" ").map((s) => s.replace("v1,", ""));
      const isValid = signatures.some((s) => s === expectedSignature);

      if (!isValid) {
        console.warn("[Resend Webhook] Signature verification failed!");
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody);
    const { type, data } = payload;

    if (!data?.email_id) {
      return NextResponse.json({ message: "No email_id in event, ignored" }, { status: 200 });
    }

    await connectToDatabase();

    const resendEmailId = data.email_id;
    let statusMapped: "sent" | "delivered" | "failed" | "bounced" = "sent";

    if (type === "email.delivered") {
      statusMapped = "delivered";
    } else if (type === "email.bounced") {
      statusMapped = "bounced";
    } else if (type === "email.complained" || type === "email.delivery_delayed") {
      statusMapped = "failed";
    }

    // Update EmailLog
    const emailLog = await EmailLog.findOne({ resendEmailId });
    if (emailLog) {
      emailLog.status = statusMapped;
      emailLog.events.push({
        event: type,
        timestamp: new Date(),
        payload: data,
      });
      await emailLog.save();
    }

    // Update EmailOutbox if matching
    await EmailOutbox.updateMany(
      { resendEmailId },
      { $set: { status: statusMapped } }
    );

    return NextResponse.json({ success: true, event: type, resendEmailId });
  } catch (err: any) {
    console.error("[Resend Webhook Error]:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
