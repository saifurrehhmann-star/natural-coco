import mongoose, { Schema, model } from 'mongoose';

/**
 * Uploaded images are stored in MongoDB so uploads work on serverless hosts
 * (Vercel) where the file system is read-only. `_id` is the SHA-256 of the
 * bytes, so identical uploads are stored once.
 */
export interface StoredImage {
  _id: string;
  mime: string;
  size: number;
  data: Buffer;
}

const imageSchema = new Schema<StoredImage>(
  {
    _id: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, versionKey: false }
);

const ImageModel =
  (mongoose.models.Image as mongoose.Model<StoredImage>) || model<StoredImage>('Image', imageSchema);

export default ImageModel;
