// Getting an event graphic ready in the browser, and storing it
import { supabase } from '@/lib/supabaseClient';

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
// The longest side kept. The largest place a graphic shows is a few hundred points wide.
const MAX_SIDE = 1600;
const UPLOAD_TIMEOUT_MS = 60_000;

// Shrinks a big image. Redrawing it also drops the photo's hidden details, such as where it was taken.
export async function prepareImage(file: File): Promise<Blob> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Choose a PNG, JPG or WebP image.');
  const unreadable = 'That image could not be read.';
  const image = await createImageBitmap(file).catch(() => { throw new Error(unreadable); });
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  // A browser that can't write WebP gives a PNG instead, which also keeps transparency
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  if (!blob) throw new Error(unreadable);
  return blob;
}

// Stores the image under a random name, so a draft's graphic can't be guessed, and returns its public link
export async function uploadThumbnail(image: Blob): Promise<string> {
  const bucket = supabase.storage.from('event-thumbnails');
  const name = `${crypto.randomUUID()}.${image.type.split('/')[1]}`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), UPLOAD_TIMEOUT_MS);
  });
  try {
    // The name is never reused, so the file can be cached for a year
    const { error } = await Promise.race([
      bucket.upload(name, image, { contentType: image.type, cacheControl: '31536000' }),
      timeout,
    ]);
    if (error) throw error;
  } finally {
    clearTimeout(timer);
  }
  return bucket.getPublicUrl(name).data.publicUrl;
}
