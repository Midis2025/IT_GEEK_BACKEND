import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { WebhookEvent } from "@/models/WebhookEvent";
import { applyWebhookEventToEmailLog } from "@/services/email.service";
import { verifyResendWebhook, WebhookVerificationError } from "@/lib/resend/webhook";
import { ResendWebhookPayload } from "@/lib/resend/email-types";

/**
 * Resend Webhook Handler (POST /api/webhooks/resend)
 * - Verifies Svix HMAC-SHA256 signature using RESEND_WEBHOOK_SECRET
 * - Prevents duplicate events through durable WebhookEvent idempotency
 * - Updates EmailLog, EmailOutbox, and Customer suppression states
 */
export async function POST(req: NextRequest) {
  let rawBody = "";

  try {
    rawBody = await req.text();

    const svixId = req.headers.get("svix-id");
    const svixTimestamp = req.headers.get("svix-timestamp");
    const svixSignature = req.headers.get("svix-signature");

    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error("[Resend Webhook Error]: RESEND_WEBHOOK_SECRET is not configured on the server");
      return NextResponse.json(
        { error: "Webhook signing secret is not configured" },
        { status: 500 }
      );
    }

    // 1. Mandatory Signature Verification
    let event: ResendWebhookPayload;
    try {
      event = verifyResendWebhook({
        payload: rawBody,
        headers: {
          id: svixId,
          timestamp: svixTimestamp,
          signature: svixSignature,
        },
        secret: webhookSecret,
      });
    } catch (verifyErr: any) {
      console.warn("[Resend Webhook] Signature verification failed:", verifyErr.message);
      return NextResponse.json(
        { error: verifyErr.message || "Invalid webhook signature" },
        { status: 401 }
      );
    }

    await connectToDatabase();

    const eventId = svixId || `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const eventType = event.type;
    const resendEmailId = event.data?.email_id;

    // 2. Durable Idempotency Check
    const existingEvent = await WebhookEvent.findOne({
      provider: "resend",
      eventId,
    });

    if (existingEvent && existingEvent.processingStatus === "processed") {
      // Event already processed: return 200 immediately without reprocessing
      return NextResponse.json({
        success: true,
        message: "Duplicate event already processed",
        eventId,
      });
    }

    // Record or update event in processing state
    let eventRecord = existingEvent;
    if (!eventRecord) {
      try {
        eventRecord = await WebhookEvent.create({
          provider: "resend",
          eventId,
          eventType,
          resendEmailId,
          receivedAt: new Date(),
          processingStatus: "processed",
          payload: event,
        });
      } catch (err: any) {
        // Handle concurrent duplicate insertion
        if (err.code === 11000) {
          return NextResponse.json({
            success: true,
            message: "Duplicate event handled concurrently",
            eventId,
          });
        }
        throw err;
      }
    }

    // 3. Process Event and update EmailLog & Customer suppression
    try {
      const result = await applyWebhookEventToEmailLog(event);

      if (eventRecord) {
        eventRecord.processingStatus = "processed";
        await eventRecord.save();
      }

      return NextResponse.json({
        success: true,
        eventId,
        type: eventType,
        resendEmailId,
        status: result.status,
      });
    } catch (procErr: any) {
      if (eventRecord) {
        eventRecord.processingStatus = "failed";
        eventRecord.processingError = procErr.message || String(procErr);
        await eventRecord.save();
      }
      throw procErr;
    }
  } catch (err: any) {
    console.error("[Resend Webhook Internal Error]:", err);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
