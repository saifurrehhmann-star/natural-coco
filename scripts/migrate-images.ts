import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateImageDataUrls } from '../server/images.ts';

const directory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(directory, '..');
const storeFile = path.join(root, 'data', 'store.json');
const uploadDirectory = path.join(root, 'public', 'uploads');

const store = JSON.parse(fs.readFileSync(storeFile, 'utf8')) as unknown;
const result = migrateImageDataUrls(store, uploadDirectory);
if (result.changed) {
  const temporaryFile = `${storeFile}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(result.value, null, 2), 'utf8');
  fs.renameSync(temporaryFile, storeFile);
}
console.log(result.changed ? 'Base64 images migrated to public/uploads.' : 'No Base64 image data found.');
