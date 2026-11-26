import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICounter extends Document<string> {
  _id: string;
  seq: number;
}

const CounterSchema = new Schema<ICounter>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: false }
);

export const Counter: Model<ICounter> =
  mongoose.models.Counter || mongoose.model<ICounter>("Counter", CounterSchema);

/**
 * Concurrency-safe atomic ID generator using MongoDB findOneAndUpdate
 * Formats: ITG-YYYY-000001
 */
export async function getNextSequence(sequenceName: string): Promise<string> {
  const currentYear = new Date().getFullYear();
  const counterKey = `${sequenceName}_${currentYear}`;

  const counter = await Counter.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const seqPadded = String(counter.seq).padStart(6, "0");
  return `ITG-${currentYear}-${seqPadded}`;
}

export default Counter;
