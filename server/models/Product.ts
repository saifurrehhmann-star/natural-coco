
import mongoose, { Schema, model } from 'mongoose';
import type { Product } from '../../src/types';

const faqSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false }
);

const variationOptionSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    priceDelta: { type: Number, required: true },
  },
  { _id: false }
);

const variationGroupSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, enum: ['single', 'multi'], required: true },
    required: { type: Boolean, required: true },
    options: { type: [variationOptionSchema], default: [] },
  },
  { _id: false }
);

const productSchema = new Schema<Product>(
  {
    id: { type: String, required: true, unique: true },
    categoryId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, required: true },
    price: { type: Number, required: true },
    originalPrice: Number,
    unit: String,
    badge: String,
    description: { type: String, required: true },
    size: String,
    howToUse: String,
    benefits: [String],
    faqs: { type: [faqSchema], default: [] },
    cityVisibility: {
      type: String,
      enum: ['nationwide', 'karachi_only', 'custom'],
    },
    allowedCityIds: {
      type: [String],
      enum: [
        'karachi', 'lahore', 'islamabad', 'rawalpindi',
        'faisalabad', 'multan', 'peshawar', 'quetta',
      ],
    },
    inStock: Boolean,
    variations: { type: [variationGroupSchema], default: [] },
  },
  { timestamps: true, id: false }
);

const ProductModel =
  mongoose.models.Product || model<Product>('Product', productSchema);

export default ProductModel;
