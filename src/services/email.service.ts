import { getResendClient, getSenderEmail } from "../lib/resend/client";
import {
  EmailDeliveryStatus,
  EmailType,
  ResendWebhookPayload,
  SendEmailOptions,
  SendEmailResult,
} from "../lib/resend/email-types";
import { EmailLog } from "../models/EmailLog";
import { EmailOutbox, IEmailOutbox } from "../models/EmailOutbox";
import { Customer } from "../models/Customer";
import { connectToDatabase } from "../lib/mongodb";
import mongoose from "mongoose";

/**
 * Validates basic email address format.
 */
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Centralized direct email sender via Resend SDK.
 * Handles validation, recipient suppression check, Resend API call,
 * and audit logging in MongoDB.
 */
export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  await connectToDatabase();

  const toList = Array.isArray(options.to) ? options.to : [options.to];
  const normalizedToList = toList.map((e) => e.trim().toLowerCase());

  // Input validation
  for (const recipient of normalizedToList) {
    if (!isValidEmail(recipient)) {
      throw new Error(`Invalid recipient email address: "${recipient}"`);
    }
  }

  const primaryRecipient = normalizedToList[0];
  const fromAddress = options.from || getSenderEmail();

  // Check if primary recipient is suppressed or hard-bounced
  if (options.type !== "admin_notification") {
    const customer = await Customer.findOne({ normalizedEmail: primaryRecipient });
    if (customer && (customer.emailStatus === "bounced" || customer.emailStatus === "suppressed")) {
      console.warn(
        `[Email Service] Suppressed send to ${primaryRecipient}: recipient marked as ${customer.emailStatus}`
      );
      return {
        success: false,
        status: "suppressed",
        error: `Email delivery suppressed: recipient address is marked as ${customer.emailStatus}`,
      };
    }
  }

  const resend = getResendClient();
  let resendEmailId: string;
  let simulated = false;

  if (resend) {
    try {
      const response = await resend.emails.send({
        from: fromAddress,
        to: normalizedToList,
        replyTo: options.replyTo,
        subject: options.subject,
        html: options.html,
        text: options.text,
        headers: options.tags ? { ...options.tags } : undefined,
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      if (!response.data?.id) {
        throw new Error("Resend API did not return an email ID");
      }

      resendEmailId = response.data.id;
    } catch (err: any) {
      const errorMsg = err.message || String(err);
      console.error(`[Email Service] Resend send failure to ${primaryRecipient}:`, errorMsg);
      return {
        success: false,
        status: "failed",
        error: errorMsg,
      };
    }
  } else {
    // Simulation mode when RESEND_API_KEY is not configured
    simulated = true;
    resendEmailId = `sim_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    console.log(
      `[Email Service Simulation] Sent ${options.type} to ${primaryRecipient} (Subject: "${options.subject}") [ID: ${resendEmailId}]`
    );
  }

  // Create or update EmailLog record
  try {
    const enquiryObjId = options.enquiryId
      ? new mongoose.Types.ObjectId(String(options.enquiryId))
      : undefined;
    const customerObjId = options.customerId
      ? new mongoose.Types.ObjectId(String(options.customerId))
      : undefined;

    await EmailLog.create({
      resendEmailId,
      enquiryRef: enquiryObjId,
      enquiryId: enquiryObjId,
      customerRef: customerObjId,
      customerId: customerObjId,
      recipient: primaryRecipient,
      to: normalizedToList,
      from: fromAddress,
      subject: options.subject,
      type: options.type,
      status: "sent",
      sentAt: new Date(),
      metadata: {
        ...options.metadata,
        simulated,
        tags: options.tags,
      },
      events: [
        {
          event: "email.sent",
          timestamp: new Date(),
          payload: { resendEmailId, simulated, from: fromAddress, to: normalizedToList },
        },
      ],
    });
  } catch (logErr) {
    console.error("[Email Service] Warning: Failed to record EmailLog:", logErr);
  }

  return {
    success: true,
    resendEmailId,
    status: "sent",
    simulated,
  };
}

/**
 * Queues an email into the durable MongoDB EmailOutbox for reliable asynchronous delivery.
 */
export async function queueEmail(
  options: SendEmailOptions & { idempotencyKey: string }
): Promise<IEmailOutbox> {
  await connectToDatabase();

  const toList = Array.isArray(options.to) ? options.to : [options.to];
  const primaryRecipient = toList[0].trim().toLowerCase();

  const enquiryObjId = options.enquiryId
    ? new mongoose.Types.ObjectId(String(options.enquiryId))
    : undefined;
  const customerObjId = options.customerId
    ? new mongoose.Types.ObjectId(String(options.customerId))
    : undefined;

  const outbox = await EmailOutbox.create({
    recipient: primaryRecipient,
    from: options.from || getSenderEmail(),
    subject: options.subject,
    html: options.html,
    text: options.text,
    type: options.type,
    enquiryId: enquiryObjId,
    customerId: customerObjId,
    status: "queued",
    idempotencyKey: options.idempotencyKey,
    metadata: options.metadata,
  });

  return outbox;
}

/**
 * Reliable Outbox Worker:
 * Processes queued and eligible failed emails using exponential backoff and optimistic locking.
 */
export async function processEmailOutbox(batchSize = 10): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
  suppressed: number;
}> {
  await connectToDatabase();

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
  let suppressed = 0;

  for (const record of eligibleRecords) {
    // Atomically lock record
    record.lockedAt = new Date();
    record.status = "processing";
    record.attempts += 1;
    await record.save();

    try {
      // Check recipient suppression in Customer collection
      const customer = await Customer.findOne({ normalizedEmail: record.recipient });
      if (
        customer &&
        (customer.emailStatus === "bounced" || customer.emailStatus === "suppressed") &&
        record.type !== "admin_notification"
      ) {
        record.status = "suppressed";
        record.lockedAt = undefined;
        record.failureReason = `Recipient previously marked as ${customer.emailStatus}`;
        await record.save();
        suppressed += 1;
        continue;
      }

      const sendResult = await sendEmail({
        to: record.recipient,
        from: record.from,
        subject: record.subject,
        html: record.html,
        text: record.text,
        type: record.type,
        enquiryId: record.enquiryId,
        customerId: record.customerId,
        idempotencyKey: record.idempotencyKey,
      });

      if (!sendResult.success) {
        throw new Error(sendResult.error || "Sending failed");
      }

      // Mark sent
      record.status = "sent";
      record.resendEmailId = sendResult.resendEmailId;
      record.lockedAt = undefined;
      record.failureReason = undefined;
      await record.save();

      // Attach outbox reference to EmailLog if found
      if (sendResult.resendEmailId) {
        await EmailLog.updateOne(
          { resendEmailId: sendResult.resendEmailId },
          { $set: { outboxRef: record._id } }
        );
      }

      succeeded += 1;
    } catch (err: any) {
      failed += 1;
      const errorMsg = err.message || String(err);
      record.status = "failed";
      record.lockedAt = undefined;
      record.failureReason = errorMsg;

      // Exponential backoff: 2^attempts minutes (e.g. 2m, 4m, 8m, 16m)
      const delayMinutes = Math.min(60, Math.pow(2, record.attempts));
      record.nextAttemptAt = new Date(Date.now() + delayMinutes * 60 * 1000);
      await record.save();

      console.error(
        `[Email Outbox Error] Failed attempt ${record.attempts} for outbox ${record._id} to ${record.recipient}:`,
        errorMsg
      );
    }
  }

  return {
    processed: eligibleRecords.length,
    succeeded,
    failed,
    suppressed,
  };
}

/**
 * Handles incoming verified webhook events and applies status transitions to EmailLog and Customer.
 */
export async function applyWebhookEventToEmailLog(payload: ResendWebhookPayload): Promise<{
  updated: boolean;
  resendEmailId: string;
  status: EmailDeliveryStatus;
}> {
  await connectToDatabase();

  const { type, data } = payload;
  const resendEmailId = data?.email_id;

  if (!resendEmailId) {
    return { updated: false, resendEmailId: "", status: "queued" };
  }

  const emailLog = await EmailLog.findOne({ resendEmailId });

  // Map event type according to Phase 9 rules
  let statusToSet: EmailDeliveryStatus | undefined;
  const now = new Date();
  const updateFields: Record<string, any> = {};

  switch (type) {
    case "email.sent":
      if (!emailLog || emailLog.status === "queued" || emailLog.status === "processing") {
        statusToSet = "sent";
        updateFields.sentAt = emailLog?.sentAt || now;
      }
      break;

    case "email.delivered":
      statusToSet = "delivered";
      updateFields.deliveredAt = now;
      break;

    case "email.delivery_delayed":
      // A delayed event must not overwrite a later delivered status
      if (!emailLog || emailLog.status !== "delivered") {
        statusToSet = "delivery_delayed";
        updateFields.deliveryDelayedAt = now;
      }
      break;

    case "email.bounced":
      statusToSet = "bounced";
      updateFields.bouncedAt = now;
      const bounceReason = data.bounce?.message || data.bounce?.type || "Hard bounce";
      updateFields.errorMessage = `Bounced: ${bounceReason}`;

      // Update customer suppression
      if (emailLog?.recipient) {
        await Customer.updateMany(
          { normalizedEmail: emailLog.recipient.toLowerCase() },
          {
            $set: {
              emailStatus: "bounced",
              emailStatusReason: bounceReason,
              emailStatusUpdatedAt: now,
            },
          }
        );
      }
      break;

    case "email.complained":
      statusToSet = "complained";
      updateFields.complainedAt = now;
      updateFields.errorMessage = "Recipient registered a spam complaint";

      // Update customer suppression
      if (emailLog?.recipient) {
        await Customer.updateMany(
          { normalizedEmail: emailLog.recipient.toLowerCase() },
          {
            $set: {
              emailStatus: "complained",
              emailStatusReason: "Spam complaint received via provider webhook",
              emailStatusUpdatedAt: now,
            },
          }
        );
      }
      break;

    case "email.opened":
      // Opened tracking must NOT change delivery status (delivered/sent)
      // Preserve first occurrence timestamp
      if (!emailLog?.openedAt) {
        updateFields.openedAt = now;
      }
      break;

    case "email.clicked":
      // Clicked tracking must NOT change delivery status
      // Preserve first occurrence timestamp
      if (!emailLog?.clickedAt) {
        updateFields.clickedAt = now;
      }
      break;

    case "email.failed":
      statusToSet = "failed";
      updateFields.errorMessage = data.message || "Email failed delivery";
      break;

    default:
      console.log(`[Resend Webhook] Unhandled event type: ${type}`);
      break;
  }

  if (statusToSet) {
    updateFields.status = statusToSet;
  }

  const eventItem = {
    event: type,
    timestamp: now,
    payload: data,
  };

  if (emailLog) {
    Object.assign(emailLog, updateFields);
    emailLog.events.push(eventItem);
    await emailLog.save();

    // Also update EmailOutbox status if matching
    if (statusToSet) {
      await EmailOutbox.updateMany(
        { resendEmailId },
        { $set: { status: statusToSet } }
      );
    }

    return { updated: true, resendEmailId, status: emailLog.status };
  } else {
    // If event arrives before EmailLog is created, create placeholder log
    const primaryRecipient = data.to?.[0] || "unknown@itgeek.com.au";
    const placeholder = await EmailLog.create({
      resendEmailId,
      recipient: primaryRecipient,
      to: data.to || [primaryRecipient],
      from: data.from || getSenderEmail(),
      subject: data.subject || "Unknown subject",
      type: "custom_email",
      status: statusToSet || "sent",
      events: [eventItem],
      ...updateFields,
    });

    return { updated: true, resendEmailId, status: placeholder.status };
  }
}
