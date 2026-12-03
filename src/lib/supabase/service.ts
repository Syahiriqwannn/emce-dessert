import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase "service role" / secret key. Needed ONLY for Admin > Users (creating and
 * deleting logins). Server-side only: never give it a NEXT_PUBLIC_ name.
 */
export function serviceKey(): string | undefined {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || undefined;
}

/** Full-access client (bypasses RLS). Always call requireAdmin() before using it. */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = serviceKey();
  if (!url || !key) return null;
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
