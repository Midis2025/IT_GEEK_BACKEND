import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISession extends Document {
  _id: mongoose.Types.ObjectId;
  tokenHash: string;
  userId: mongoose.Types.ObjectId;
  ipAddress?: string;
  userAgent?: string;
  expiresAt: Date;
  lastActivityAt: Date;
  revoked: boolean;
  mfaVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    ipAddress: { type: String, required: false },
    userAgent: { type: String, required: false },
    expiresAt: { type: Date, required: true, index: { expires: "0s" } }, // TTL index
    lastActivityAt: { type: Date, default: Date.now },
    revoked: { type: Boolean, default: false, index: true },
    mfaVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

SessionSchema.index({ userId: 1, revoked: 1 });

export const Session: Model<ISession> =
  mongoose.models.Session || mongoose.model<ISession>("Session", SessionSchema);

export default Session;
