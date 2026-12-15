import mongoose, { Schema, model } from 'mongoose';
import type { HeroSlide } from '../../src/types';

type BannerDocument = HeroSlide & { sortOrder?: number };

const bannerSchema = new Schema<BannerDocument>(
  {
    id: { type: String, required: true, unique: true },
    eyebrow: { type: String, required: true },
    title: { type: String, required: true },
    subtitle: { type: String, required: true },
    price: { type: String, default: '' },
    cta: { type: String, required: true },
    // Category the button scrolls to; empty: the top of the shop section.
    ctaCategoryId: { type: String, default: '' },
    image: { type: String, required: true },
    align: {
      type: String,
      enum: ['left', 'right'],
    },
    tone: {
      type: String,
      enum: ['palm', 'cream', 'coral'],
      required: true,
    },
    // Slide position in the homepage slider.
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, id: false }
);

const BannerModel =
  (mongoose.models.Banner as mongoose.Model<BannerDocument>) ||
  model<BannerDocument>('Banner', bannerSchema);

export default BannerModel;
