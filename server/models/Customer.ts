import mongoose, { Schema, model } from 'mongoose';

export interface CustomerDocument {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  city?: string;
  address?: string;
  registeredAt: string;
  totalOrders: number;
  totalSpent: number;
  status: 'active' | 'blocked';
  notes?: string;
  tokenVersion: number;
}

const customerSchema = new Schema<CustomerDocument>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    city: String,
    address: String,
    registeredAt: { type: String, required: true },
    totalOrders: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['active', 'blocked'],
      default: 'active',
    },
    notes: String,
    // Incremented on password reset so older sign-in tokens stop working.
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true, id: false }
);

customerSchema.index({ phone: 1 });

const CustomerModel =
  (mongoose.models.Customer as mongoose.Model<CustomerDocument>) ||
  model<CustomerDocument>('Customer', customerSchema);

export default CustomerModel;
