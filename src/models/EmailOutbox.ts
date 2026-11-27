import mongoose, { Schema, Document, Model } from "mongoose";
import { EmailDeliveryStatus, EmailType } from "../lib/resend/email-types";

export interface IEmailOutbox extends Document {
  _id: mongoose.Types.ObjectId;
  recipient: string;
  from?: string;
  subject: string;
  html: string;
  text?: string;
  type: EmailType;
  enquiryId?: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  status: EmailDeliveryStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lockedAt?: Date;
  resendEmailId?: string;
  failureReason?: string;
  idempotencyKey: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const EmailOutboxSchema = new Schema<IEmailOutbox>(
  {
    recipient: { type: String, required: true, lowercase: true, trim: true },
    from: { type: String, required: false },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    text: { type: String, required: false },
    type: {
      type: String,
      enum: [
        "customer_confirmation",
        "admin_notification",
        "enquiry_status_update",
        "followup_reminder",
        "employee_invitation",
        "custom_email",
      ],
      required: true,
      index: true,
    },
    enquiryId: { type: Schema.Types.ObjectId, ref: "Enquiry", required: false, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: false, index: true },
    status: {
      type: String,
      enum: [
        "queued",
        "processing",
        "sent",
        "delivered",
        "delivery_delayed",
        "bounced",
        "complained",
        "failed",
        "suppressed",
      ],
      default: "queued",
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    nextAttemptAt: { type: Date, default: Date.now, index: true },
    lockedAt: { type: Date, required: false },
    resendEmailId: { type: String, required: false, index: true },
    failureReason: { type: String, required: false },
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    metadata: { type: Schema.Types.Mixed, required: false },
  },
  { timestamps: true }
);

EmailOutboxSchema.index({ status: 1, nextAttemptAt: 1 });

export const EmailOutbox: Model<IEmailOutbox> =
  mongoose.models.EmailOutbox || mongoose.model<IEmailOutbox>("EmailOutbox", EmailOutboxSchema);

export default EmailOutbox;
