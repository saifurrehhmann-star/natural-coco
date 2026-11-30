import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'image/x-icon': 'ico',
};

export function saveImageDataUrl(value: string, uploadDirectory: string): string {
  if (!value.startsWith('data:image/')) return value;
  const match = value.match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
  if (!match) throw new Error('Unsupported or invalid image data.');
  const mime = match[1].toLowerCase();
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length) throw new Error('The uploaded image is empty.');
  if (bytes.length > 12 * 1024 * 1024) throw new RangeError('Image is too large. Maximum upload size is 12 MB.');

  fs.mkdirSync(uploadDirectory, { recursive: true });
  const digest = createHash('sha256').update(bytes).digest('hex');
  const extension = extensions[mime] || mime.split('/')[1].replace(/[^a-z0-9]/g, '').slice(0, 10) || 'img';
  const filename = `${digest}.${extension}`;
  const output = path.join(uploadDirectory, filename);
  if (!fs.existsSync(output)) {
    try { fs.writeFileSync(output, bytes, { flag: 'wx' }); }
    catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    }
  }
  return `/uploads/${filename}`;
}

export function migrateImageDataUrls(value: unknown, uploadDirectory: string): { value: unknown; changed: boolean } {
  if (typeof value === 'string') {
    if (!value.startsWith('data:image/')) return { value, changed: false };
    return { value: saveImageDataUrl(value, uploadDirectory), changed: true };
  }
  if (Array.isArray(value)) {
    let changed = false;
    for (let i = 0; i < value.length; i++) {
      const migrated = migrateImageDataUrls(value[i], uploadDirectory);
      value[i] = migrated.value;
      changed ||= migrated.changed;
    }
    return { value, changed };
  }
  if (value && typeof value === 'object') {
    let changed = false;
    for (const key of Object.keys(value)) {
      const migrated = migrateImageDataUrls((value as Record<string, unknown>)[key], uploadDirectory);
      (value as Record<string, unknown>)[key] = migrated.value;
      changed ||= migrated.changed;
    }
    return { value, changed };
  }
  return { value, changed: false };
}
