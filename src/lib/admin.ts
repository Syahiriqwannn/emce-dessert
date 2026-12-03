import 'server-only';
import { redirect } from 'next/navigation';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createClient } from './supabase/server';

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

/** Flash messages, passed as ?ok=code / ?err=code after a redirect. */
export const FLASH_OK: Record<string, string> = {
  product_added: 'Product added successfully.',
  product_updated: 'Product updated successfully.',
  product_status: 'Product status updated.',
  product_deleted: 'Product deleted.',
  category_added: 'Category added.',
  category_updated: 'Category updated.',
  category_deleted: 'Category deleted.',
  settings_saved: 'Settings saved.',
  product_duplicated: 'Product duplicated. The copy is set to "Sold out" until you finish editing it.',
  order_updated: 'Order updated.',
  order_deleted: 'Order deleted.',
  admin_added: 'Admin added. They can now sign in at /admin/login.',
  admin_removed: 'Admin removed. Their login no longer works.',
};

export const FLASH_ERR: Record<string, string> = {
  invalid_product: 'Invalid product.',
  product_not_found: 'Product not found.',
  invalid_category: 'Invalid category.',
  category_has_products: 'This category still has products. Reassign or delete those products first.',
  db_error: 'Database error. Please try again.',
  invalid_order: 'Invalid order.',
  invalid_email: 'Please enter a valid email address.',
  weak_password: 'Password must be 8 to 72 characters.',
  admin_exists: 'This email is already an admin.',
  admin_self: "You can't remove yourself. Ask another admin to do it.",
  admin_last: "You can't remove the last admin.",
  no_service_key: 'Admin > Users needs SUPABASE_SERVICE_ROLE_KEY. See the steps on this page.',
};

export function flashFrom(sp: Record<string, string | string[] | undefined>) {
  const ok = typeof sp.ok === 'string' ? FLASH_OK[sp.ok] : undefined;
  if (ok) return { type: 'success' as const, msg: ok };
  const err = typeof sp.err === 'string' ? FLASH_ERR[sp.err] : undefined;
  if (err) return { type: 'error' as const, msg: err };
  return null;
}
