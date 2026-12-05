
import mongoose, { Schema, model } from 'mongoose';

const adminSchema = new Schema(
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
  { timestamps: true, id: false }
);

const AdminModel =
  mongoose.models.Admin || model('Admin', adminSchema);

export default AdminModel;
