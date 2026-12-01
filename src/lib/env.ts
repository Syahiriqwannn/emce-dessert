/** Supabase connection settings (read lazily so `next build` works without them). */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = supabaseKey();
  if (!url || !anonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local (or set them in Vercel).',
    );
  }
  return { url, anonKey };
}

/** New Supabase projects show a "publishable" key (sb_publishable_...); older ones an "anon" key. Either works. */
export function supabaseKey(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

export const IMAGE_BUCKET = 'product-images';
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB per image
