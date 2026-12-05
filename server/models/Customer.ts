import mongoose, { Schema, model } from 'mongoose';

const customerSchema = new Schema(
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
  },
  { timestamps: true, id: false }
);

const CustomerModel =
  mongoose.models.Customer || model('Customer', customerSchema);

export default CustomerModel;