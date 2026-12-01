import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { supabaseEnv } from '@/lib/env';

/**
 * Anonymous client for the public website (no cookies, never cached).
 * RLS limits it to active products, categories and settings.
 */
export function createPublicClient() {
  const { url, anonKey } = supabaseEnv();
  return createSupabaseClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
