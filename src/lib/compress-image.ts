'use client';
/**
 * Shrink a photo in the browser BEFORE uploading (max 1600px, ~80% quality).
 * Phone photos of 4-8 MB usually become 200-500 KB, so uploads are fast and
 * stay under the 3 MB limit. If anything fails, the original file is returned.
 */
const MAX_SIDE = 1600;

export async function compressImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();

    // JPG stays JPG; PNG/WEBP -> WEBP (keeps transparency)
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.8));
    if (!blob || blob.type !== type || blob.size >= file.size) return file;
    const ext = type === 'image/jpeg' ? 'jpg' : 'webp';
    const name = file.name.replace(/\.[^.]+$/, '') + '.' + ext;
    return new File([blob], name, { type, lastModified: Date.now() });
  } catch {
    return file;
  }
}
