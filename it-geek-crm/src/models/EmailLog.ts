import mongoose, { Schema, Document, Model } from "mongoose";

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
  customerRef?: mongoose.Types.ObjectId;
  recipient: string;
  subject: string;
  type: string;
  status: "queued" | "sent" | "delivered" | "failed" | "bounced";
  events: IEmailLogEvent[];
  errorDetails?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    resendEmailId: { type: String, required: true, index: true },
    outboxRef: { type: Schema.Types.ObjectId, ref: "EmailOutbox", required: false },
    enquiryRef: { type: Schema.Types.ObjectId, ref: "Enquiry", required: false, index: true },
    customerRef: { type: Schema.Types.ObjectId, ref: "Customer", required: false },
    recipient: { type: String, required: true, lowercase: true, trim: true, index: true },
    subject: { type: String, required: true },
    type: { type: String, required: true },
    status: {
      type: String,
      enum: ["queued", "sent", "delivered", "failed", "bounced"],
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
    errorDetails: { type: String, required: false },
  },
  { timestamps: true }
);

EmailLogSchema.index({ createdAt: -1 });

export const EmailLog: Model<IEmailLog> =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>("EmailLog", EmailLogSchema);

export default EmailLog;
