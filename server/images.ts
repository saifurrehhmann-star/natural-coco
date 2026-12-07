import { createHash } from 'node:crypto';
import ImageModel from './models/Image';

/** Image types accepted for upload, mapped to the file extension used in URLs. */
export const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export class ImageUploadError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/**
 * Stores a `data:image/...;base64,` value in MongoDB and returns its public URL
 * (`/api/images/<sha256>.<ext>`). Any other string (an existing URL or path,
 * or a preset icon name) is returned unchanged.
 */
export async function saveImageDataUrl(value: string): Promise<string> {
  if (typeof value !== 'string' || !value.startsWith('data:')) return value;

  const match = value.match(/^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) throw new ImageUploadError('Unsupported or invalid image data.');

  const mime = match[1].toLowerCase();
  const extension = IMAGE_TYPES[mime];
  if (!extension) {
    throw new ImageUploadError('Please upload a JPG, PNG, WebP, GIF, AVIF or SVG image.');
  }

  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length) throw new ImageUploadError('The uploaded image is empty.');
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new ImageUploadError('Image is too large. Maximum upload size is 8 MB.', 413);
  }

  const digest = createHash('sha256').update(bytes).digest('hex');
  await ImageModel.updateOne(
    { _id: digest },
    { $setOnInsert: { _id: digest, mime, size: bytes.length, data: bytes } },
    { upsert: true }
  );
  return `/api/images/${digest}.${extension}`;
}

/** Converts every data-URL image field in a list of records. */
export async function saveImageFields<T extends Record<string, unknown>>(
  records: T[],
  field: keyof T
): Promise<T[]> {
  return Promise.all(
    records.map(async (record) =>
      typeof record[field] === 'string'
        ? { ...record, [field]: await saveImageDataUrl(record[field] as string) }
        : record
    )
  );
}
