import mongoose, { Schema, Document, Model } from "mongoose";
import {
  SERVICE_CATEGORIES,
  ServiceCategory,
  ENQUIRY_STATUSES,
  EnquiryStatus,
  ENQUIRY_PRIORITIES,
  EnquiryPriority,
} from "../types/constants";

export interface IInternalNote {
  _id?: mongoose.Types.ObjectId;
  note: string;
  author: mongoose.Types.ObjectId;
  authorName: string;
  createdAt: Date;
}

export interface IEnquiry extends Document {
  _id: mongoose.Types.ObjectId;
  enquiryId: string;
  customer: mongoose.Types.ObjectId;
  customerName: string;
  email: string;
  normalizedEmail: string;
  phone?: string;
  serviceCategory: ServiceCategory;
  issueDescription: string;
  status: EnquiryStatus;
  priority: EnquiryPriority;
  assignedTo?: mongoose.Types.ObjectId;
  source: string;
  idempotencyKey?: string;
  internalNotes: IInternalNote[];
  createdAt: Date;
  updatedAt: Date;
}

const InternalNoteSchema = new Schema<IInternalNote>(
  {
    note: { type: String, required: true },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    authorName: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const EnquirySchema = new Schema<IEnquiry>(
  {
    enquiryId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customer: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    customerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    normalizedEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, required: false, trim: true },
    serviceCategory: {
      type: String,
      enum: SERVICE_CATEGORIES,
      required: true,
      index: true,
    },
    issueDescription: { type: String, required: true },
    status: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: "New",
      index: true,
    },
    priority: {
      type: String,
      enum: ENQUIRY_PRIORITIES,
      default: "Medium",
      index: true,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },
    source: { type: String, default: "Website Form" },
    idempotencyKey: {
      type: String,
      required: false,
      sparse: true,
      unique: true,
      index: true,
    },
    internalNotes: {
      type: [InternalNoteSchema],
      default: [],
    },
  },
  { timestamps: true }
);

// Compound & text search indexes
EnquirySchema.index({ status: 1, priority: 1, createdAt: -1 });
EnquirySchema.index({ customer: 1, createdAt: -1 });
EnquirySchema.index({ assignedTo: 1, status: 1 });
EnquirySchema.index({
  enquiryId: "text",
  customerName: "text",
  email: "text",
  phone: "text",
  issueDescription: "text",
});

export const Enquiry: Model<IEnquiry> =
  mongoose.models.Enquiry || mongoose.model<IEnquiry>("Enquiry", EnquirySchema);

export default Enquiry;
