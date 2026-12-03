'use server';
/**
 * All admin mutations (replaces the POST handlers of the admin-*.php pages).
 * Server Actions are POST-only and origin-checked by Next.js (CSRF protection).
 * Every action re-checks admin access, and RLS enforces it again in the database.
 */
import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { siteUrl } from '@/lib/site';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { requireAdmin } from '@/lib/admin';
import { getProduct } from '@/lib/data';
import { IMAGE_BUCKET, MAX_UPLOAD_BYTES } from '@/lib/env';
import { validId } from '@/lib/format';
import { cleanPrice, normaliseWhatsApp, priceOk, strLen, toPrice } from '@/lib/validate';
import type { PriceType } from '@/lib/types';
import { SETTINGS_FIELDS } from './settings-fields';
import { validLat, validLng } from '@/lib/delivery';
import { parseYmd } from '@/lib/booking';
import { optimiseImage } from '@/lib/image-server';

/** Make every public + admin page show fresh data straight away. */
function revalidateEverything() {
  revalidatePath('/', 'layout');
}

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === 'string' ? v : '';
};

/* =====================================================================
 * Auth
 * ===================================================================== */

export interface LoginState {
  error: string;
  email: string;
}

export async function loginAction(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = str(fd, 'email').trim();
  const password = str(fd, 'password');
  if (!email || !password) return { error: 'Please enter your email and password.', email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await new Promise((r) => setTimeout(r, 400)); // slow down guessing
    const msg = /rate|too many/i.test(error.message)
      ? 'Too many failed attempts. Please wait a few minutes and try again.'
      : 'Invalid email or password.';
    return { error: msg, email };
  }

  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (isAdmin !== true) {
    await supabase.auth.signOut();
    return { error: 'This account does not have admin access.', email };
  }

  redirect('/admin');
}

/* ---------- Forgot / reset password ---------- */

export interface ForgotState {
  sent: boolean;
  error: string;
  email: string;
}

/** Email a password-reset link. Always shows the same message (doesn't reveal which emails exist). */
export async function forgotPasswordAction(_prev: ForgotState, fd: FormData): Promise<ForgotState> {
  const email = str(fd, 'email').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { sent: false, error: 'Please enter a valid email address.', email };
  }
  const h = await headers();
  const origin = h.get('origin') || siteUrl();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/admin/auth/confirm?next=/admin/reset-password`,
  });
  if (error && /rate|too many|security purposes/i.test(error.message)) {
    return { sent: false, error: 'Too many requests. Please wait a few minutes and try again.', email };
  }
  return { sent: true, error: '', email };
}

export interface ResetState {
  error: string;
}

/** Set a new password for the logged-in user (after the reset link, or "Change password"). */
export async function resetPasswordAction(_prev: ResetState, fd: FormData): Promise<ResetState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Your reset link has expired. Please request a new one.' };

  const password = str(fd, 'password');
  const confirm = str(fd, 'confirm');
  if (password.length < 8) return { error: 'Password must be at least 8 characters.' };
  if (password.length > 72) return { error: 'Password is too long (max 72 characters).' };
  if (password !== confirm) return { error: 'The two passwords do not match.' };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const msg = /different from the old/i.test(error.message)
      ? 'The new password must be different from the old one.'
      : /weak|short|characters/i.test(error.message)
        ? `Password is too weak: ${error.message}`
        : 'Could not update the password. Please try again.';
    return { error: msg };
  }
  redirect('/admin/reset-password?done=1');
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}

/* =====================================================================
 * Images (Supabase Storage bucket "product-images")
 * ===================================================================== */

/** Detect the REAL file type from its first bytes, not just the extension. */
function sniffImage(b: Uint8Array): { mime: string; ext: string } | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' };
  if (
    b.length > 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF' &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP'
  ) return { mime: 'image/webp', ext: 'webp' };
  return null;
}

/** Validate + upload (JPG/JPEG/PNG/WEBP, max 3 MB). Returns the new object name. */
async function uploadImage(
  supabase: SupabaseClient,
  file: FormDataEntryValue | null,
): Promise<{ name: string | null; error?: string }> {
  if (!file || typeof file === 'string' || file.size === 0) return { name: null };
  if (file.size > MAX_UPLOAD_BYTES) return { name: null, error: 'Image is too large. Maximum size is 3 MB.' };

  const ext = (file.name.split('.').pop() ?? '').toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind || !['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return { name: null, error: 'Only JPG, JPEG, PNG and WEBP images are allowed.' };
  }

  // Shrink + recompress so the photo loads fast on phones
  const small = await optimiseImage(bytes, kind.mime);
  const name = newImageName(small.ext);

  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(name, small.bytes, {
    contentType: small.mime,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) return { name: null, error: `Could not save the image (${error.message}).` };
  return { name };
}

/** Unique, safe file name (same pattern as the PHP version). */
function newImageName(ext: string) {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}_${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
  return `emce_${stamp}_${randomBytes(4).toString('hex')}.${ext}`;
}

async function deleteImage(supabase: SupabaseClient, name: string | null | undefined) {
  if (name && /^emce_\w+\.(jpg|png|webp)$/.test(name)) {
    await supabase.storage.from(IMAGE_BUCKET).remove([name]);
  }
}

/* =====================================================================
 * Products
 * ===================================================================== */

export interface ProductFormValues {
  product_name: string;
  category_id: string;
  description: string;
  price: string;
  price_type: PriceType;
  is_active: boolean;
  is_featured: boolean;
  image: string | null;
  variations: { variation_name: string; variation_price: string }[];
  addons: { addon_name: string; addon_price: string }[];
  gallery: { id: number; image: string }[]; // saved gallery photos
  galleryAdd: string[]; // just uploaded (object names), saved on submit
  galleryRemove: number[]; // gallery ids ticked for removal
}

const IMAGE_NAME = /^emce_\w+\.(jpg|png|webp)$/;

export interface ProductFormState {
  errors: string[];
  values?: ProductFormValues;
  seq: number;
}

export async function saveProductAction(prev: ProductFormState, fd: FormData): Promise<ProductFormState> {
  const { supabase } = await requireAdmin();
  const id = validId(str(fd, 'id'));
  const isEdit = str(fd, 'id') !== '';

  // Existing product (image name comes from the DB, never from the form)
  let oldImage: string | null = null;
  let oldGallery: { id: number; image: string }[] = [];
  if (isEdit) {
    const existing = id ? await getProduct(id, supabase) : null;
    if (!existing) redirect('/admin/products?err=product_not_found');
    oldImage = existing.image;
    oldGallery = existing.images.map((im) => ({ id: im.id, image: im.image }));
  }
  const galleryAdd = [...new Set(fd.getAll('gallery_add').map(String))].filter((n) => IMAGE_NAME.test(n)).slice(0, 12);
  const removeIds = fd.getAll('gallery_remove').map((x) => validId(String(x))).filter((x): x is number => !!x);
  const galleryRemove = oldGallery.filter((g) => removeIds.includes(g.id)).map((g) => g.id);

  const priceType = str(fd, 'price_type');
  const v: ProductFormValues = {
    product_name: str(fd, 'product_name').trim(),
    category_id: str(fd, 'category_id'),
    description: str(fd, 'description').trim(),
    price: cleanPrice(str(fd, 'price')),
    price_type: (['fixed', 'range', 'starting_from'].includes(priceType) ? priceType : 'fixed') as PriceType,
    is_active: str(fd, 'is_active') !== '0',
    is_featured: str(fd, 'is_featured') === '1',
    image: oldImage,
    variations: [],
    addons: [],
    gallery: oldGallery,
    galleryAdd,
    galleryRemove,
  };
  const errors: string[] = [];

  if (v.product_name === '' || strLen(v.product_name) > 150) errors.push('Product name is required (max 150 characters).');
  const categoryId = validId(v.category_id);
  if (!categoryId) {
    errors.push('Please choose a category.');
  } else {
    const { count } = await supabase.from('categories').select('id', { count: 'exact', head: true }).eq('id', categoryId);
    if (!count) errors.push('Selected category does not exist.');
  }
  if (strLen(v.description) > 3000) errors.push('Description is too long (max 3000 characters).');
  if (!['fixed', 'range', 'starting_from'].includes(priceType)) errors.push('Invalid price type.');
  if (v.price !== '' && !priceOk(v.price)) errors.push('Price must be a valid number (e.g. 12 or 12.50).');

  // Variations: rows of name + price (empty rows are ignored)
  const names = fd.getAll('var_name').map((x) => (typeof x === 'string' ? x : ''));
  const prices = fd.getAll('var_price').map((x) => (typeof x === 'string' ? x : ''));
  names.forEach((raw, i) => {
    const n = raw.trim();
    const pr = cleanPrice(prices[i] ?? '');
    if (n === '' && pr === '') return;
    if (n === '' || strLen(n) > 150) errors.push('Each variation needs a name (max 150 characters).');
    else if (!priceOk(pr)) errors.push(`Variation "${n}" needs a valid price.`);
    v.variations.push({ variation_name: n, variation_price: pr });
  });

  // Add-ons: optional extras with their own price (empty rows are ignored)
  const addonNames = fd.getAll('addon_name').map((x) => (typeof x === 'string' ? x : ''));
  const addonPrices = fd.getAll('addon_price').map((x) => (typeof x === 'string' ? x : ''));
  addonNames.forEach((raw, i) => {
    const n = raw.trim();
    const pr = cleanPrice(addonPrices[i] ?? '');
    if (n === '' && pr === '') return;
    if (n === '' || strLen(n) > 150) errors.push('Each add-on needs a name (max 150 characters).');
    else if (!priceOk(pr)) errors.push(`Add-on "${n}" needs a valid price.`);
    v.addons.push({ addon_name: n, addon_price: pr });
  });

  // A product needs a price OR variations, unless it is "price on request" (starting_from)
  if (v.price === '' && !v.variations.length && v.price_type !== 'starting_from') {
    errors.push('Enter a price or add at least one variation.');
  }

  const fail = (errs: string[]): ProductFormState => ({ errors: [...new Set(errs)], values: v, seq: prev.seq + 1 });
  if (errors.length) return fail(errors);

  // 1) Image upload
  const up = await uploadImage(supabase, fd.get('image'));
  if (up.error) return fail([up.error]);
  let image = oldImage;
  if (up.name) image = up.name; // replaced
  else if (str(fd, 'remove_image') === '1') image = null; // removed

  // 2) Product + variations in one transaction (Postgres function)
  const { data: savedId, error } = await supabase.rpc('save_product', {
    p_id: isEdit ? id : null,
    p_category_id: categoryId,
    p_product_name: v.product_name,
    p_description: v.description,
    p_image: image,
    p_price: v.price === '' ? null : toPrice(v.price),
    p_price_type: v.price_type,
    p_is_active: v.is_active,
    p_is_featured: v.is_featured,
    p_variations: v.variations.map((x) => ({ name: x.variation_name, price: toPrice(x.variation_price) })),
    p_addons: v.addons.map((x) => ({ name: x.addon_name, price: toPrice(x.addon_price) })),
  });
  if (error) {
    await deleteImage(supabase, up.name); // don't leave orphan uploads
    return fail(['Database error while saving the product. Please try again.']);
  }
  const productId = Number(savedId);

  // 3) Remove the replaced / removed old file
  if (image !== oldImage) await deleteImage(supabase, oldImage);

  // 4) Gallery: remove ticked photos, add newly uploaded ones at the end
  if (galleryRemove.length) {
    await supabase.from('product_images').delete().eq('product_id', productId).in('id', galleryRemove);
    for (const g of oldGallery.filter((x) => galleryRemove.includes(x.id))) await deleteImage(supabase, g.image);
  }
  if (galleryAdd.length) {
    const start = oldGallery.length + 1;
    await supabase
      .from('product_images')
      .insert(galleryAdd.map((name, i) => ({ product_id: productId, image: name, sort_order: (start + i) * 10 })));
  }

  revalidateEverything();
  redirect(`/admin/products?ok=${isEdit ? 'product_updated' : 'product_added'}`);
}

export async function toggleProductAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = validId(str(fd, 'id'));
  if (!id) redirect('/admin/products?err=invalid_product');

  const { data, error } = await supabase.from('products').select('is_active').eq('id', id).maybeSingle();
  if (error || !data) redirect('/admin/products?err=product_not_found');

  const upd = await supabase.from('products').update({ is_active: !data.is_active }).eq('id', id);
  if (upd.error) redirect('/admin/products?err=db_error');

  revalidateEverything();
  redirect('/admin/products?ok=product_status');
}

export async function deleteProductAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = validId(str(fd, 'id'));
  if (!id) redirect('/admin/products?err=invalid_product');

  const { data } = await supabase.from('products').select('image, product_images(image)').eq('id', id).maybeSingle();
  if (!data) redirect('/admin/products?err=product_not_found');

  // variations, add-ons and gallery rows are removed by ON DELETE CASCADE
  const del = await supabase.from('products').delete().eq('id', id);
  if (del.error) redirect('/admin/products?err=db_error');
  await deleteImage(supabase, data.image);
  for (const g of (data.product_images ?? []) as { image: string }[]) await deleteImage(supabase, g.image);

  revalidateEverything();
  redirect('/admin/products?ok=product_deleted');
}

/** Copy a storage photo to a new unique name (so the copy can be edited/deleted on its own). */
async function copyImage(supabase: SupabaseClient, name: string | null): Promise<string | null> {
  if (!name || !IMAGE_NAME.test(name)) return null;
  const to = newImageName(name.split('.').pop() ?? 'jpg');
  const { error } = await supabase.storage.from(IMAGE_BUCKET).copy(name, to);
  return error ? null : to;
}

/** Duplicate: copies details, variations, add-ons and photos. The copy starts as Sold out. */
export async function duplicateProductAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = validId(str(fd, 'id'));
  if (!id) redirect('/admin/products?err=invalid_product');
  const src = await getProduct(id, supabase);
  if (!src) redirect('/admin/products?err=product_not_found');

  const { data: newId, error } = await supabase.rpc('duplicate_product', { p_id: id });
  if (error || !newId) redirect('/admin/products?err=db_error');

  const main = await copyImage(supabase, src.image);
  if (main) await supabase.from('products').update({ image: main }).eq('id', newId);
  const copies: { product_id: number; image: string; sort_order: number }[] = [];
  for (const im of src.images) {
    const c = await copyImage(supabase, im.image);
    if (c) copies.push({ product_id: Number(newId), image: c, sort_order: im.sort_order });
  }
  if (copies.length) await supabase.from('product_images').insert(copies);

  revalidateEverything();
  redirect(`/admin/products/${newId}/edit?ok=product_duplicated`);
}

/* =====================================================================
 * Orders
 * ===================================================================== */

const ORDER_STATUSES = ['new', 'confirmed', 'completed', 'cancelled'];

export async function updateOrderStatusAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = validId(str(fd, 'id'));
  const status = str(fd, 'status');
  const back = str(fd, 'back').startsWith('/admin/orders') ? str(fd, 'back') : '/admin/orders';
  if (!id || !ORDER_STATUSES.includes(status)) redirect(`/admin/orders?err=invalid_order`);
  const { error } = await supabase.from('orders').update({ status }).eq('id', id);
  if (error) redirect('/admin/orders?err=db_error');
  revalidatePath('/admin', 'layout');
  redirect(`${back}${back.includes('?') ? '&' : '?'}ok=order_updated`);
}

export async function deleteOrderAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = validId(str(fd, 'id'));
  if (!id) redirect('/admin/orders?err=invalid_order');
  const { error } = await supabase.from('orders').delete().eq('id', id);
  if (error) redirect('/admin/orders?err=db_error');
  revalidatePath('/admin', 'layout');
  redirect('/admin/orders?ok=order_deleted');
}

/** Selected orders: set one status for all of them, or delete them all. */
export async function bulkOrdersAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const ids = [...new Set(str(fd, 'ids').split(',').map(validId).filter((n): n is number => !!n))].slice(0, 500);
  const op = str(fd, 'op');
  const back = str(fd, 'back').startsWith('/admin/orders') ? str(fd, 'back') : '/admin/orders';
  if (!ids.length) redirect(`/admin/orders?err=invalid_order`);
  let ok: string;
  if (op === 'delete') {
    const { error } = await supabase.from('orders').delete().in('id', ids);
    if (error) redirect('/admin/orders?err=db_error');
    ok = 'order_deleted';
  } else {
    const status = str(fd, 'status');
    if (!ORDER_STATUSES.includes(status)) redirect(`/admin/orders?err=invalid_order`);
    const { error } = await supabase.from('orders').update({ status }).in('id', ids);
    if (error) redirect('/admin/orders?err=db_error');
    ok = 'order_updated';
  }
  revalidatePath('/admin', 'layout');
  redirect(`${back}${back.includes('?') ? '&' : '?'}ok=${ok}`);
}

/* =====================================================================
 * Categories (a category that still has products cannot be deleted)
 * ===================================================================== */

export interface CategoryFormState {
  errors: string[];
  values?: { category_name: string; description: string };
  seq: number;
}

export async function saveCategoryAction(prev: CategoryFormState, fd: FormData): Promise<CategoryFormState> {
  const { supabase } = await requireAdmin();
  const isEdit = str(fd, 'action') === 'edit';
  const id = validId(str(fd, 'id'));
  const name = str(fd, 'category_name').trim();
  const desc = str(fd, 'description').trim();
  const errors: string[] = [];

  if (name === '' || strLen(name) > 100) errors.push('Category name is required (max 100 characters).');
  if (isEdit && !id) errors.push('Invalid category.');
  if (!errors.length) {
    // Name must be unique
    let q = supabase.from('categories').select('id', { count: 'exact', head: true }).eq('category_name', name);
    if (isEdit && id) q = q.neq('id', id);
    const { count } = await q;
    if (count) errors.push('A category with this name already exists.');
  }

  const fail = (errs: string[]): CategoryFormState => ({
    errors: errs,
    values: { category_name: name, description: desc },
    seq: prev.seq + 1,
  });
  if (errors.length) return fail(errors);

  const res = isEdit
    ? await supabase.from('categories').update({ category_name: name, description: desc }).eq('id', id!)
    : await supabase.from('categories').insert({ category_name: name, description: desc });
  if (res.error) {
    return fail([res.error.code === '23505' ? 'A category with this name already exists.' : 'Database error. Please try again.']);
  }

  revalidateEverything();
  redirect(`/admin/categories?ok=${isEdit ? 'category_updated' : 'category_added'}`);
}

export async function deleteCategoryAction(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = validId(str(fd, 'id'));
  if (!id) redirect('/admin/categories?err=invalid_category');

  const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('category_id', id);
  if (count && count > 0) redirect('/admin/categories?err=category_has_products');

  const del = await supabase.from('categories').delete().eq('id', id);
  if (del.error) {
    redirect(`/admin/categories?err=${del.error.code === '23503' ? 'category_has_products' : 'db_error'}`);
  }

  revalidateEverything();
  redirect('/admin/categories?ok=category_deleted');
}

/* =====================================================================
 * Settings
 * ===================================================================== */

export interface SettingsFormState {
  errors: string[];
  values?: Record<string, string>;
  seq: number;
}

export async function saveSettingsAction(prev: SettingsFormState, fd: FormData): Promise<SettingsFormState> {
  const { supabase } = await requireAdmin();
  const vals: Record<string, string> = {};
  for (const f of SETTINGS_FIELDS) vals[f.key] = str(fd, f.key).trim();
  const errors: string[] = [];

  // ---- Order dates ----
  vals.closed_weekdays = [...new Set(fd.getAll('closed_weekdays').map(String).filter((x) => /^[0-6]$/.test(x)))].sort().join(',');
  const lead = vals.order_lead_days === '' ? 0 : Number(vals.order_lead_days);
  if (!Number.isInteger(lead) || lead < 0 || lead > 60) errors.push('"Book at least" must be a whole number of days from 0 to 60.');
  else vals.order_lead_days = String(lead);
  const max = vals.max_orders_per_day === '' ? 0 : Number(vals.max_orders_per_day);
  if (!Number.isInteger(max) || max < 0 || max > 999) errors.push('"Max orders per day" must be a whole number from 0 to 999 (0 = no limit).');
  else vals.max_orders_per_day = String(max);
  const rawDates = vals.closed_dates.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  const badDates = rawDates.filter((x) => !parseYmd(x));
  if (badDates.length) errors.push(`Closed dates: "${badDates.slice(0, 3).join('", "')}" is not a valid date. Use 25/12/2026 or 2026-12-25.`);
  else vals.closed_dates = [...new Set(rawDates.map((x) => parseYmd(x)!))].sort().join(', ');

  if (vals.business_name === '') errors.push('Business name is required.');
  const wa = normaliseWhatsApp(vals.whatsapp_number);
  if (!wa) errors.push('Enter a valid WhatsApp number with country code, e.g. 60123456789.');
  else vals.whatsapp_number = wa;
  // Store origin for the COD fee: both empty (= default) or both valid numbers
  if (vals.store_lat !== '' || vals.store_lng !== '') {
    const lat = Number(vals.store_lat);
    const lng = Number(vals.store_lng);
    if (vals.store_lat === '' || vals.store_lng === '' || !validLat(lat) || !validLng(lng)) {
      errors.push('Store latitude/longitude must be valid numbers, e.g. 1.900000 and 102.960000 (or leave both empty).');
    } else {
      vals.store_lat = lat.toFixed(6);
      vals.store_lng = lng.toFixed(6);
    }
  }
  if (Object.values(vals).some((x) => strLen(x) > 2000)) errors.push('One of the fields is too long.');

  if (errors.length) return { errors, values: vals, seq: prev.seq + 1 };

  const { error } = await supabase
    .from('settings')
    .upsert(
      Object.entries(vals).map(([setting_key, setting_value]) => ({ setting_key, setting_value })),
      { onConflict: 'setting_key' },
    );
  if (error) return { errors: ['Database error. Please try again.'], values: vals, seq: prev.seq + 1 };

  revalidateEverything();
  redirect('/admin/settings?ok=settings_saved');
}

/* =====================================================================
 * Admin users (needs SUPABASE_SERVICE_ROLE_KEY on the server)
 * ===================================================================== */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Find an existing login by email (the admin API has no email filter, so page through). */
async function findAuthUserId(svc: NonNullable<ReturnType<typeof createServiceClient>>, email: string) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await svc.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return null;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

/** Add an admin: creates the login (or reuses an existing one) and lists it in public.admins. */
export async function addAdminAction(fd: FormData) {
  await requireAdmin();
  const svc = createServiceClient();
  if (!svc) redirect('/admin/users?err=no_service_key');
  const email = str(fd, 'email').trim().toLowerCase();
  const password = str(fd, 'password');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) redirect('/admin/users?err=invalid_email');

  let userId = await findAuthUserId(svc, email);
  if (userId) {
    const { data } = await svc.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
    if (data) redirect('/admin/users?err=admin_exists');
  } else {
    if (password.length < 8 || password.length > 72) redirect('/admin/users?err=weak_password');
    const { data, error } = await svc.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) redirect('/admin/users?err=db_error');
    userId = data.user.id;
  }
  const { error } = await svc.from('admins').insert({ user_id: userId, email });
  if (error) redirect('/admin/users?err=db_error');
  revalidatePath('/admin/users');
  redirect('/admin/users?ok=admin_added');
}

/** Remove an admin: deletes their login (which also removes them from public.admins). */
export async function removeAdminAction(fd: FormData) {
  const { user } = await requireAdmin();
  const svc = createServiceClient();
  if (!svc) redirect('/admin/users?err=no_service_key');
  const id = str(fd, 'id');
  if (!UUID.test(id)) redirect('/admin/users?err=db_error');
  if (id === user.id) redirect('/admin/users?err=admin_self');
  const { count } = await svc.from('admins').select('user_id', { count: 'exact', head: true });
  if ((count ?? 0) <= 1) redirect('/admin/users?err=admin_last');

  const { error } = await svc.auth.admin.deleteUser(id);
  if (error) {
    // Login couldn't be deleted: at least take away admin access
    const { error: e2 } = await svc.from('admins').delete().eq('user_id', id);
    if (e2) redirect('/admin/users?err=db_error');
  }
  revalidatePath('/admin/users');
  redirect('/admin/users?ok=admin_removed');
}
