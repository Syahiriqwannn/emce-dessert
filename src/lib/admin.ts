import 'server-only';
import { redirect } from 'next/navigation';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createClient } from './supabase/server';
import { fail } from './data';
import { SETTINGS_FIELDS } from '@/app/(admin)/admin/settings-fields';

/** Current user + whether they are listed in public.admins. */
export async function getAdmin(): Promise<{ supabase: SupabaseClient; user: User | null; isAdmin: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, isAdmin: false };
  const { data } = await supabase.rpc('is_admin');
  return { supabase, user, isAdmin: data === true };
}

/** Protect admin pages / actions: redirect to login when not an admin. */
export async function requireAdmin(): Promise<{ supabase: SupabaseClient; user: User }> {
  const { supabase, user, isAdmin } = await getAdmin();
  if (!user) redirect('/admin/login');
  if (!isAdmin) redirect('/admin/login?denied=1');
  return { supabase, user };
}

/** Current values of every admin-editable setting ('' when not set yet). */
export async function loadSettingsValues(supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data, error } = await supabase.from('settings').select('setting_key, setting_value');
  if (error) fail('settings', error);
  const all = new Map((data ?? []).map((r) => [r.setting_key as string, (r.setting_value as string | null) ?? '']));
  return Object.fromEntries(SETTINGS_FIELDS.map((f) => [f.key, all.get(f.key) ?? '']));
}

/** Flash messages, passed as ?ok=code / ?err=code after a redirect. */
export const FLASH_OK: Record<string, string> = {
  product_added: 'Product added successfully.',
  product_updated: 'Product updated successfully.',
  product_status: 'Product status updated.',
  featured_order: 'Featured order saved. The homepage now shows them in this order.',
  product_deleted: 'Product deleted.',
  category_added: 'Category added.',
  category_updated: 'Category updated.',
  category_deleted: 'Category deleted.',
  settings_saved: 'Settings saved.',
  product_duplicated: 'Product duplicated. The copy is set to "Sold out" until you finish editing it.',
  order_updated: 'Order updated.',
  order_deleted: 'Order deleted.',
};

export const FLASH_ERR: Record<string, string> = {
  invalid_product: 'Invalid product.',
  product_not_found: 'Product not found.',
  invalid_category: 'Invalid category.',
  category_has_products: 'This category still has products. Reassign or delete those products first.',
  db_error: 'Database error. Please try again.',
  invalid_order: 'Invalid order.',
};

export function flashFrom(sp: Record<string, string | string[] | undefined>) {
  const ok = typeof sp.ok === 'string' ? FLASH_OK[sp.ok] : undefined;
  if (ok) return { type: 'success' as const, msg: ok };
  const err = typeof sp.err === 'string' ? FLASH_ERR[sp.err] : undefined;
  if (err) return { type: 'error' as const, msg: err };
  return null;
}
