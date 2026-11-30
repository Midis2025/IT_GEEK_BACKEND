import mongoose, { Schema, Document, Model } from "mongoose";
import { EmailDeliveryStatus } from "../lib/resend/email-types";
import "./Enquiry";
import "./Customer";

export interface IEmailLogEvent {
  event: string;
  timestamp: Date;
  payload?: any;
}

export interface IEmailLog extends Document {
  _id: mongoose.Types.ObjectId;
  resendEmailId: string;
  outboxRef?: mongoose.Types.ObjectId;
  enquiryRef?: mongoose.Types.ObjectId;
  enquiryId?: mongoose.Types.ObjectId;
  customerRef?: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  recipient: string;
  to: string[];
  from: string;
  subject: string;
  type: string;
  status: EmailDeliveryStatus;
  events: IEmailLogEvent[];
  errorMessage?: string;
  errorDetails?: string;

  sentAt?: Date;
  deliveredAt?: Date;
  deliveryDelayedAt?: Date;
  bouncedAt?: Date;
  complainedAt?: Date;
  openedAt?: Date;
  clickedAt?: Date;

  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    resendEmailId: { type: String, required: true, index: true },
    outboxRef: { type: Schema.Types.ObjectId, ref: "EmailOutbox", required: false },
    enquiryRef: { type: Schema.Types.ObjectId, ref: "Enquiry", required: false, index: true },
    enquiryId: { type: Schema.Types.ObjectId, ref: "Enquiry", required: false, index: true },
    customerRef: { type: Schema.Types.ObjectId, ref: "Customer", required: false, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: false, index: true },
    recipient: { type: String, required: true, lowercase: true, trim: true, index: true },
    to: { type: [String], default: [] },
    from: { type: String, required: true, default: "IT Geek <onboarding@resend.dev>" },
    subject: { type: String, required: true },
    type: { type: String, required: true, index: true },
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
    events: [
      {
        event: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        payload: { type: Schema.Types.Mixed },
      },
    ],
    errorMessage: { type: String, required: false },
    errorDetails: { type: String, required: false },

    sentAt: { type: Date, required: false },
    deliveredAt: { type: Date, required: false },
    deliveryDelayedAt: { type: Date, required: false },
    bouncedAt: { type: Date, required: false },
    complainedAt: { type: Date, required: false },
    openedAt: { type: Date, required: false },
    clickedAt: { type: Date, required: false },

    metadata: { type: Schema.Types.Mixed, required: false },
  },
  { timestamps: true }
);

EmailLogSchema.index({ createdAt: -1 });
EmailLogSchema.index({ status: 1, createdAt: -1 });
EmailLogSchema.index({ recipient: 1, createdAt: -1 });

export const EmailLog: Model<IEmailLog> =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>("EmailLog", EmailLogSchema);

export default EmailLog;
