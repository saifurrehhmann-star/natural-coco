import mongoose, { Schema, model } from 'mongoose';
import type { OrderDetails } from '../../src/types';

const pickupSchema = new Schema(
  {
    id: String,
    city: String,
    name: String,
    address: String,
    mapUrl: String,
    hours: String,
    readyIn: String,
  },
  { _id: false }
);

const variationSchema = new Schema(
  {
    groupId: String,
    groupName: String,
    optionId: String,
    label: String,
    priceDelta: Number,
  },
  { _id: false }
);

const itemSchema = new Schema(
  {
    key: { type: String, required: true },
    productId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, required: true },
    basePrice: { type: Number, required: true },
    variations: { type: [variationSchema], default: [] },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new Schema<OrderDetails>(
  {
    ref: { type: String, required: true, unique: true },
    mode: {
      type: String,
      enum: ['delivery', 'pickup'],
      required: true,
    },
    cityId: { type: String, default: null },
    deliveryArea: String,
    pickup: { type: pickupSchema, default: null },
    address: { type: String, required: true },
    phone: { type: String, required: true },
    customerName: String,
    customerEmail: String,
    customerId: String,
    items: { type: [itemSchema], default: [] },
    itemsTotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    voucherCode: String,
    tax: { type: Number, required: true },
    deliveryFee: { type: Number, required: true },
    total: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentMethodId: String,
    paymentStatus: String,
    notes: String,
    placedAt: { type: String, required: true },
    eta: { type: String, required: true },
    stage: {
      type: String,
      enum: ['placed', 'prep', 'transit', 'delivered'],
      default: 'placed',
    },
  },
  { timestamps: true, id: false }
);

orderSchema.index({ createdAt: -1 });

const OrderModel =
  (mongoose.models.Order as mongoose.Model<OrderDetails>) ||
  model<OrderDetails>('Order', orderSchema);

export default OrderModel;
