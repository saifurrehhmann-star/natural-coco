
import mongoose, { Schema, model } from 'mongoose';
import type { HeroSlide } from '../../src/types';

const bannerSchema = new Schema<HeroSlide>(
  {
    id: { type: String, required: true, unique: true },
    eyebrow: { type: String, required: true },
    title: { type: String, required: true },
    subtitle: { type: String, required: true },
    price: { type: String, required: true },
    cta: { type: String, required: true },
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
  },
  { timestamps: true, id: false }
);

const BannerModel =
  mongoose.models.Banner || model<HeroSlide>('Banner', bannerSchema);

export default BannerModel;
	