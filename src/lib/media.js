// Limits that keep storage small. The server enforces the same (see supabase/setup.sql).
export const MAX_FILES = 3; // photos, videos and sound clips together, per report
export const MAX_VIDEOS = 1;
export const MAX_VIDEO_SECONDS = 30;
export const MAX_BYTES = {
  image: 15 * 1024 * 1024, // before shrinking; after shrinking photos are ~150–250 KB
  video: 15 * 1024 * 1024,
  audio: 5 * 1024 * 1024,
};
export const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
export const AUDIO_BITS_PER_SECOND = 32000; // speech quality: ~0.25 MB per minute

export function kindOf(type = '') {
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  return null;
}

const toBlob = (canvas, type, quality) => new Promise((r) => canvas.toBlob(r, type, quality));

// Re-saves every photo at max 1600 px as WebP (JPEG where the browser can't make WebP).
// Re-saving also strips hidden details such as the GPS location the phone stored in the photo.
export async function prepareImage(file, maxSide = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    let blob = await toBlob(canvas, 'image/webp', 0.78);
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', 0.8);
    if (!blob) throw new Error('encode failed');
    return blob;
  } catch {
    // Formats the browser can't open (e.g. some HEIC files) can't be cleaned, so we refuse them.
    throw new Error(`${file.name} couldn't be read as a photo. Try a JPEG or PNG.`);
  }
}

export function videoDuration(file) {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (d) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.preload = 'metadata';
    v.onloadedmetadata = () => done(v.duration);
    v.onerror = () => done(NaN);
    setTimeout(() => done(NaN), 8000);
    v.src = url;
  });
}

export function formatBytes(n) {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function uid() {
  return (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, '').slice(0, 16);
}
