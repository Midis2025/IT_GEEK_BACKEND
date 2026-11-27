import mongoose, { Schema, Document, Model } from "mongoose";

export interface IWebhookEvent extends Document {
  _id: mongoose.Types.ObjectId;
  provider: "resend";
  eventId: string; // svix-id or event id
  eventType: string;
  resendEmailId?: string;
  receivedAt: Date;
  processingStatus: "processed" | "ignored" | "failed";
  processingError?: string;
  payload: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>(
  {
    provider: { type: String, required: true, default: "resend", index: true },
    eventId: { type: String, required: true, index: true },
    eventType: { type: String, required: true, index: true },
    resendEmailId: { type: String, required: false, index: true },
    receivedAt: { type: Date, default: Date.now },
    processingStatus: {
      type: String,
      enum: ["processed", "ignored", "failed"],
      default: "processed",
      index: true,
    },
    processingError: { type: String, required: false },
    payload: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

// Compound unique index ensuring durable idempotency
WebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });
WebhookEventSchema.index({ receivedAt: -1 });

export const WebhookEvent: Model<IWebhookEvent> =
  mongoose.models.WebhookEvent ||
  mongoose.model<IWebhookEvent>("WebhookEvent", WebhookEventSchema);

export default WebhookEvent;
