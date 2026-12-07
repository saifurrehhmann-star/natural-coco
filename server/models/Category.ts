import mongoose, { Schema, model } from 'mongoose';
import type { Category } from '../../src/types';

type CategoryDocument = Category & { sortOrder?: number };

const categorySchema = new Schema<CategoryDocument>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, required: true },
    nationwide: { type: Boolean, required: true },
    emoji: { type: String, required: true },
    // Display position on the storefront (set by the admin's reorder buttons).
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, id: false }
);

const CategoryModel =
  (mongoose.models.Category as mongoose.Model<CategoryDocument>) ||
  model<CategoryDocument>('Category', categorySchema);

export default CategoryModel;
