import mongoose, { Schema, Document, Model } from "mongoose";
import { ROLES, Role, Permission } from "../types/constants";

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  customPermissions: Permission[];
  isActive: boolean;
  mfaEnabled: boolean;
  mfaSecretEncrypted?: string;
  mfaRecoveryCodes: Array<{
    codeHash: string;
    used: boolean;
    usedAt?: Date;
  }>;
  invitedBy?: mongoose.Types.ObjectId;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ROLES,
      default: "Support Agent",
    },
    customPermissions: {
      type: [String],
      default: [],
    },
    isActive: { type: Boolean, default: true },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecretEncrypted: { type: String, required: false },
    mfaRecoveryCodes: [
      {
        codeHash: { type: String, required: true },
        used: { type: Boolean, default: false },
        usedAt: { type: Date, required: false },
      },
    ],
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: false },
    lastLoginAt: { type: Date, required: false },
  },
  { timestamps: true }
);

// Indexes
UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ role: 1, isActive: 1 });
UserSchema.index(
  { role: 1 },
  {
    name: "unique_superadmin_role",
    unique: true,
    partialFilterExpression: { role: "Superadmin" },
  }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);

export default User;
