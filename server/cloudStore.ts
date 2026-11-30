import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const storeTable = process.env.SUPABASE_STORE_TABLE || 'natura_app_store';
const uploadsBucket = process.env.SUPABASE_UPLOADS_BUCKET || 'natura-uploads';

export const cloudStoreEnabled = Boolean(supabaseUrl && serviceRoleKey);

const supabase = cloudStoreEnabled
  ? createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;

export async function readCloudStore<T>(): Promise<T | null> {
  if (!supabase) throw new Error('Supabase server credentials are not configured.');
  const { data, error } = await supabase
    .from(storeTable)
    .select('payload')
    .eq('id', 'main')
    .maybeSingle();
  if (error) throw error;
  return (data?.payload as T | undefined) ?? null;
}

export async function writeCloudStore(payload: unknown): Promise<void> {
  if (!supabase) throw new Error('Supabase server credentials are not configured.');
  const { error } = await supabase
    .from(storeTable)
    .upsert({ id: 'main', payload, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw error;
}

export async function uploadImageDataUrl(value: string): Promise<string> {
  if (!supabase) throw new Error('Supabase server credentials are not configured.');
  const match = value.match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
  if (!match) throw new Error('Unsupported or invalid image data.');
  const contentType = match[1].toLowerCase();
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length) throw new Error('The uploaded image is empty.');
  if (bytes.length > 12 * 1024 * 1024) {
    throw new RangeError('Image is too large. Maximum upload size is 12 MB.');
  }
  const extension = contentType.split('/')[1].replace(/[^a-z0-9]/g, '').slice(0, 10) || 'img';
  const filename = `${createHash('sha256').update(bytes).digest('hex')}.${extension}`;
  const { error } = await supabase.storage.from(uploadsBucket).upload(filename, bytes, {
    contentType,
    upsert: true,
    cacheControl: '31536000',
  });
  if (error) throw error;
  return supabase.storage.from(uploadsBucket).getPublicUrl(filename).data.publicUrl;
}
