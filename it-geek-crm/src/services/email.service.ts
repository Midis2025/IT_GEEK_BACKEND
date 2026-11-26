import { Resend } from "resend";
import { EmailOutbox, IEmailOutbox } from "../models/EmailOutbox";
import { EmailLog } from "../models/EmailLog";
import { Activity } from "../models/Activity";
import { connectToDatabase } from "../lib/mongodb";
import mongoose from "mongoose";

let resendInstance: Resend | null = null;
function getResend(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith("re_mock")) {
    return null;
  }
  if (!resendInstance) {
    resendInstance = new Resend(apiKey);
  }
  return resendInstance;
}

/**
 * Reliable Outbox Worker:
 * Processes queued and eligible failed emails using exponential backoff and optimistic locking
 */
export async function processEmailOutbox(batchSize = 10): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
}> {
  await connectToDatabase();
  const resend = getResend();
  const emailSender = process.env.EMAIL_FROM || "IT Geek <onboarding@resend.dev>";

  const now = new Date();
  const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);

  // Find eligible queued or retriable emails
  const eligibleRecords = await EmailOutbox.find({
    status: { $in: ["queued", "failed"] },
    attempts: { $lt: 5 },
    nextAttemptAt: { $lte: now },
    $or: [{ lockedAt: null }, { lockedAt: { $lt: tenMinutesAgo } }],
  })
    .limit(batchSize)
    .sort({ nextAttemptAt: 1 });

  let succeeded = 0;
  let failed = 0;

  for (const record of eligibleRecords) {
    // Lock record
    record.lockedAt = new Date();
    record.status = "processing";
    record.attempts += 1;
    await record.save();

    try {
      let resendId = `mock_${record._id}_${Date.now()}`;

      if (resend) {
        const response = await resend.emails.send({
          from: emailSender,
          to: record.recipient,
          subject: record.subject,
          html: record.html,
          headers: {
            "X-Entity-Ref-ID": String(record._id),
          },
        });

        if (response.error) {
          throw new Error(response.error.message);
        }
        if (response.data?.id) {
          resendId = response.data.id;
        }
      } else {
        console.log(`[Email Outbox Simulation] Sent email to ${record.recipient} (Subject: ${record.subject})`);
      }

      // Mark sent
      record.status = "sent";
      record.resendEmailId = resendId;
      record.lockedAt = undefined;
      record.failureReason = undefined;
      await record.save();

      // Create EmailLog
      await EmailLog.create({
        resendEmailId: resendId,
        outboxRef: record._id,
        enquiryRef: record.enquiryId,
        customerRef: record.customerId,
        recipient: record.recipient,
        subject: record.subject,
        type: record.type,
        status: "sent",
        events: [
          {
            event: "sent",
            timestamp: new Date(),
            payload: { resendEmailId: resendId, attempts: record.attempts },
          },
        ],
      });

      succeeded += 1;
    } catch (err: any) {
      failed += 1;
      const errorMsg = err.message || String(err);
      record.status = "failed";
      record.lockedAt = undefined;
      record.failureReason = errorMsg;

      // Exponential backoff: 2^attempts minutes
      const delayMinutes = Math.pow(2, record.attempts);
      record.nextAttemptAt = new Date(Date.now() + delayMinutes * 60 * 1000);
      await record.save();

      console.error(`[Email Outbox Error] Failed sending ${record._id} to ${record.recipient}:`, errorMsg);
    }
  }

  return {
    processed: eligibleRecords.length,
    succeeded,
    failed,
  };
}
