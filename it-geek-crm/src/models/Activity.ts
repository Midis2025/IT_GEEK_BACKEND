import mongoose, { Schema, Document, Model } from "mongoose";

export interface IActivity extends Document {
  _id: mongoose.Types.ObjectId;
  enquiry?: mongoose.Types.ObjectId;
  customer?: mongoose.Types.ObjectId;
  actor: {
    userId?: mongoose.Types.ObjectId;
    name: string;
    email: string;
    type: "system" | "user" | "customer";
  };
  action: string;
  details: string;
  metadata?: Record<string, any>;
  timestamp: Date;
}

const ActivitySchema = new Schema<IActivity>(
  {
    enquiry: { type: Schema.Types.ObjectId, ref: "Enquiry", required: false, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: false, index: true },
    actor: {
      userId: { type: Schema.Types.ObjectId, ref: "User", required: false },
      name: { type: String, required: true },
      email: { type: String, required: true },
      type: { type: String, enum: ["system", "user", "customer"], required: true },
    },
    action: { type: String, required: true, index: true },
    details: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

ActivitySchema.index({ enquiry: 1, timestamp: -1 });
ActivitySchema.index({ customer: 1, timestamp: -1 });

export const Activity: Model<IActivity> =
  mongoose.models.Activity || mongoose.model<IActivity>("Activity", ActivitySchema);

export default Activity;
