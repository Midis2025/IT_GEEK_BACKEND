import mongoose, { Schema, Document, Model } from "mongoose";
import { ROLES, Role, Permission } from "../types/constants";

export interface IInvitation extends Document {
  _id: mongoose.Types.ObjectId;
  email: string;
  role: Role;
  permissions: Permission[];
  tokenHash: string;
  expiresAt: Date;
  invitedBy: mongoose.Types.ObjectId;
  status: "pending" | "accepted" | "revoked" | "expired";
  acceptedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema = new Schema<IInvitation>(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ROLES, required: true },
    permissions: { type: [String], default: [] },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "revoked", "expired"],
      default: "pending",
      index: true,
    },
    acceptedAt: { type: Date, required: false },
  },
  { timestamps: true }
);

export const Invitation: Model<IInvitation> =
  mongoose.models.Invitation || mongoose.model<IInvitation>("Invitation", InvitationSchema);

export default Invitation;
