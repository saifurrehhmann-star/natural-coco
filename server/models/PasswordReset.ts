import mongoose, { Schema, model } from 'mongoose';

/** Pending password-reset codes. Only a hash of the code is stored. */
export interface PasswordResetEntry {
  email: string;
  role: 'admin' | 'customer';
  otpHash: string;
  attempts: number;
  expiresAt: Date;
}

const passwordResetSchema = new Schema<PasswordResetEntry>(
  {
    email: { type: String, required: true },
    role: { type: String, enum: ['admin', 'customer'], required: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, versionKey: false }
);

passwordResetSchema.index({ email: 1, role: 1 }, { unique: true });

const PasswordResetModel =
  (mongoose.models.PasswordReset as mongoose.Model<PasswordResetEntry>) ||
  model<PasswordResetEntry>('PasswordReset', passwordResetSchema);

export default PasswordResetModel;
