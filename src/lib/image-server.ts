import 'server-only';
import sharp from 'sharp';

export const MAX_SIDE = 1600; // px - plenty for phones and laptops

/**
 * Shrink + recompress a product photo so it loads fast on phones.
 * JPG stays JPG; PNG/WEBP become WEBP (keeps transparency).
 * Also fixes photos that appear sideways (EXIF rotation).
 * Returns the original bytes if the result would not be smaller.
 */
export async function optimiseImage(
  input: Uint8Array,
  mime: string,
): Promise<{ bytes: Uint8Array; mime: string; ext: string }> {
  const fallbackExt = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  try {
    const img = sharp(input, { failOn: 'none' }).rotate().resize({
      width: MAX_SIDE,
      height: MAX_SIDE,
      fit: 'inside',
      withoutEnlargement: true,
    });
    const out =
      mime === 'image/jpeg'
        ? { buf: await img.jpeg({ quality: 80, mozjpeg: true }).toBuffer(), mime: 'image/jpeg', ext: 'jpg' }
        : { buf: await img.webp({ quality: 82 }).toBuffer(), mime: 'image/webp', ext: 'webp' };
    if (out.buf.length < input.length) return { bytes: new Uint8Array(out.buf), mime: out.mime, ext: out.ext };
  } catch {
    /* not decodable by sharp: keep the original */
  }
  return { bytes: input, mime, ext: fallbackExt };
}
