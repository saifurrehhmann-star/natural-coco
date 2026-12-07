import mongoose, { Schema, model } from 'mongoose';

export interface AdminDocument {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  tokenVersion: number;
}

const adminSchema = new Schema<AdminDocument>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    createdAt: { type: String, required: true },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: false, updatedAt: true }, id: false }
);

const AdminModel =
  (mongoose.models.Admin as mongoose.Model<AdminDocument>) ||
  model<AdminDocument>('Admin', adminSchema);

export default AdminModel;
