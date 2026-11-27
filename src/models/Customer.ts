import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICustomer extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  normalizedEmail: string;
  phone?: string;
  firstEnquiryDate: Date;
  lastEnquiryDate: Date;
  totalEnquiries: number;
  customerNotes?: string;
  tags: string[];

  // Email delivery & suppression flags
  emailStatus?: "active" | "bounced" | "complained" | "suppressed";
  emailStatusReason?: string;
  emailStatusUpdatedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    normalizedEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, required: false, trim: true },
    firstEnquiryDate: { type: Date, default: Date.now },
    lastEnquiryDate: { type: Date, default: Date.now },
    totalEnquiries: { type: Number, default: 1 },
    customerNotes: { type: String, required: false },
    tags: { type: [String], default: [] },

    emailStatus: {
      type: String,
      enum: ["active", "bounced", "complained", "suppressed"],
      default: "active",
      index: true,
    },
    emailStatusReason: { type: String, required: false },
    emailStatusUpdatedAt: { type: Date, required: false },
  },
  { timestamps: true }
);

CustomerSchema.index({ normalizedEmail: 1 }, { unique: true });
CustomerSchema.index({ lastEnquiryDate: -1 });
CustomerSchema.index({ name: "text", email: "text", phone: "text" });

export const Customer: Model<ICustomer> =
  mongoose.models.Customer || mongoose.model<ICustomer>("Customer", CustomerSchema);

export default Customer;
