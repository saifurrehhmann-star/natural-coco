import mongoose, { Schema, model } from 'mongoose';

/** Shared rate-limit counters (works across serverless instances). */
export interface RateLimitEntry {
  key: string;
  count: number;
  resetAt: Date;
}

const rateLimitSchema = new Schema<RateLimitEntry>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 0 },
    // MongoDB removes the entry automatically once the window has passed.
    resetAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false }
);

const RateLimitModel =
  (mongoose.models.RateLimit as mongoose.Model<RateLimitEntry>) ||
  model<RateLimitEntry>('RateLimit', rateLimitSchema);

export default RateLimitModel;
