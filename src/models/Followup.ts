import mongoose, { Schema, Document, Model } from "mongoose";

export interface IFollowup extends Document {
  _id: mongoose.Types.ObjectId;
  enquiry: mongoose.Types.ObjectId;
  customer: mongoose.Types.ObjectId;
  assignedTo: mongoose.Types.ObjectId;
  dueDate: Date;
  notes?: string;
  status: "pending" | "completed" | "rescheduled" | "cancelled";
  completedAt?: Date;
  completedBy?: mongoose.Types.ObjectId;
  rescheduledAt?: Date;
  rescheduledReason?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FollowupSchema = new Schema<IFollowup>(
  {
    enquiry: { type: Schema.Types.ObjectId, ref: "Enquiry", required: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dueDate: { type: Date, required: true, index: true },
    notes: { type: String, required: false },
    status: {
      type: String,
      enum: ["pending", "completed", "rescheduled", "cancelled"],
      default: "pending",
      index: true,
    },
    completedAt: { type: Date, required: false },
    completedBy: { type: Schema.Types.ObjectId, ref: "User", required: false },
    rescheduledAt: { type: Date, required: false },
    rescheduledReason: { type: String, required: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

FollowupSchema.index({ status: 1, dueDate: 1 });
FollowupSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });

export const Followup: Model<IFollowup> =
  mongoose.models.Followup || mongoose.model<IFollowup>("Followup", FollowupSchema);

export default Followup;
