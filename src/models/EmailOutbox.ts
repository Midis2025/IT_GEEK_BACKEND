import mongoose, { Schema, Document, Model } from "mongoose";

export interface IEmailOutbox extends Document {
  _id: mongoose.Types.ObjectId;
  recipient: string;
  subject: string;
  html: string;
  text?: string;
  type:
    | "customer_confirmation"
    | "admin_notification"
    | "employee_invitation"
    | "password_reset"
    | "followup_reminder"
    | "custom_email";
  enquiryId?: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  status: "queued" | "processing" | "sent" | "delivered" | "failed" | "bounced";
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lockedAt?: Date;
  resendEmailId?: string;
  failureReason?: string;
  idempotencyKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmailOutboxSchema = new Schema<IEmailOutbox>(
  {
    recipient: { type: String, required: true, lowercase: true, trim: true },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    text: { type: String, required: false },
    type: {
      type: String,
      enum: [
        "customer_confirmation",
        "admin_notification",
        "employee_invitation",
        "password_reset",
        "followup_reminder",
        "custom_email",
      ],
      required: true,
      index: true,
    },
    enquiryId: { type: Schema.Types.ObjectId, ref: "Enquiry", required: false, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: false },
    status: {
      type: String,
      enum: ["queued", "processing", "sent", "delivered", "failed", "bounced"],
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
  },
  { timestamps: true }
);

EmailOutboxSchema.index({ status: 1, nextAttemptAt: 1 });

export const EmailOutbox: Model<IEmailOutbox> =
  mongoose.models.EmailOutbox || mongoose.model<IEmailOutbox>("EmailOutbox", EmailOutboxSchema);

export default EmailOutbox;
