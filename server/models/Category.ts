
import mongoose, { Schema, model } from 'mongoose';
import type { Category } from '../../src/types';

const categorySchema = new Schema<Category>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    tagline: { type: String, required: true },
    nationwide: { type: Boolean, required: true },
    emoji: { type: String, required: true },
  },
  { timestamps: true, id: false }
);

const CategoryModel =
  mongoose.models.Category || model<Category>('Category', categorySchema);

export default CategoryModel;
