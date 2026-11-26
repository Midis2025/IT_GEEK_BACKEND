import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISetting extends Document<string> {
  _id: string; // "app_settings" singleton
  businessInfo: {
    name: string;
    phone: string;
    email: string;
    address: string;
    websiteUrl: string;
    supportHours: string;
  };
  emailSettings: {
    senderName: string;
    senderEmail: string;
    adminNotificationEmail: string;
  };
  serviceCategories: string[];
  statuses: string[];
  priorities: string[];
  security: {
    initialSetupCompleted: boolean;
    setupCompletedAt?: Date;
    mfaRequiredForSuperadmin: boolean;
    maxLoginAttempts: number;
    lockoutDurationMinutes: number;
    sessionExpiryHours: number;
  };
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SettingSchema = new Schema<ISetting>(
  {
    _id: { type: String, default: "app_settings" },
    businessInfo: {
      name: { type: String, default: "IT Geek" },
      phone: { type: String, default: "1300 000 000" },
      email: { type: String, default: "support@itgeek.com.au" },
      address: { type: String, default: "Australia" },
      websiteUrl: { type: String, default: "https://itgeek.com.au" },
      supportHours: { type: String, default: "Mon–Fri, 9am–6pm AEST" },
    },
    emailSettings: {
      senderName: { type: String, default: "IT Geek" },
      senderEmail: { type: String, default: "onboarding@resend.dev" },
      adminNotificationEmail: { type: String, default: "support@itgeek.com.au" },
    },
    serviceCategories: {
      type: [String],
      default: [
        "Microsoft 365 help",
        "Antivirus & security help",
        "Free security check",
        "One-off Fix ($99)",
        "Home Protect ($19/month)",
        "Business Care ($39/user/month)",
        "Something else",
      ],
    },
    statuses: {
      type: [String],
      default: [
        "New",
        "Contacted",
        "In Progress",
        "Waiting for Customer",
        "Resolved",
        "Closed",
        "Spam",
      ],
    },
    priorities: {
      type: [String],
      default: ["Low", "Medium", "High", "Urgent"],
    },
    security: {
      initialSetupCompleted: { type: Boolean, default: false },
      setupCompletedAt: { type: Date, required: false },
      mfaRequiredForSuperadmin: { type: Boolean, default: true },
      maxLoginAttempts: { type: Number, default: 5 },
      lockoutDurationMinutes: { type: Number, default: 15 },
      sessionExpiryHours: { type: Number, default: 24 },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: false },
  },
  { timestamps: true }
);

export const Setting: Model<ISetting> =
  mongoose.models.Setting || mongoose.model<ISetting>("Setting", SettingSchema);

export default Setting;
