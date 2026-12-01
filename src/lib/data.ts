import 'server-only';
import { cache } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createPublicClient } from './supabase/public';
import type { Category, Product, Settings } from './types';
import { sortPrice } from './format';

/** Product + category name + variations, in one request. */
export const PRODUCT_SELECT =
  '*, categories(category_name), product_variations(id, product_id, variation_name, variation_price), ' +
  'product_addons(id, product_id, addon_name, addon_price), product_images(id, image, sort_order)';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapProduct(r: any): Product {
  return {
    id: Number(r.id),
    category_id: Number(r.category_id),
    category_name: r.categories?.category_name ?? '',
    product_name: r.product_name,
    description: r.description,
    image: r.image,
    price: r.price === null || r.price === undefined ? null : Number(r.price),
    price_type: r.price_type,
    is_active: Boolean(r.is_active),
    is_featured: Boolean(r.is_featured),
    created_at: r.created_at,
    updated_at: r.updated_at,
    variations: ((r.product_variations ?? []) as Product['variations'])
      .map((v) => ({
        ...v,
        id: Number(v.id),
        product_id: Number(v.product_id),
        variation_price: Number(v.variation_price),
      }))
      .sort((a, b) => a.id - b.id),
    addons: ((r.product_addons ?? []) as Product['addons'])
      .map((a) => ({
        ...a,
        id: Number(a.id),
        product_id: Number(a.product_id),
        addon_price: Number(a.addon_price),
      }))
      .sort((a, b) => a.id - b.id),
    images: ((r.product_images ?? []) as Product['images'])
      .map((im) => ({ id: Number(im.id), image: im.image, sort_order: Number(im.sort_order) }))
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
    sort_order: Number(r.sort_order ?? 1000),
  };
}

export function fail(what: string, error: { message: string }): never {
  throw new Error(`Could not load ${what}: ${error.message}`);
}

/** All settings as key => value (one query per request). */
export const getSettings = cache(async (): Promise<Settings> => {
  const { data, error } = await createPublicClient().from('settings').select('setting_key, setting_value');
  if (error) fail('settings', error);
  const s: Settings = {};
  for (const r of data ?? []) s[r.setting_key] = r.setting_value ?? '';
  return s;
});

export async function getCategories(): Promise<Category[]> {
  const { data, error } = await createPublicClient()
    .from('categories')
    .select('id, category_name, description')
    .order('id');
  if (error) fail('categories', error);
  return (data ?? []).map((c) => ({ ...c, id: Number(c.id) }));
}

/** Categories + number of active products (homepage). */
export async function getCategoriesWithCounts(): Promise<(Category & { cnt: number })[]> {
  const [cats, prods] = await Promise.all([
    getCategories(),
    createPublicClient().from('products').select('category_id').eq('is_active', true),
  ]);
  if (prods.error) fail('products', prods.error);
  const counts = new Map<number, number>();
  for (const p of prods.data ?? []) {
    const k = Number(p.category_id);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return cats.map((c) => ({ ...c, cnt: counts.get(c.id) ?? 0 }));
}

/** Featured active products; fallback = latest active products. */
export async function getFeaturedProducts(): Promise<Product[]> {
  const db = createPublicClient();
  const featured = await db
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .eq('is_featured', true)
    .order('sort_order')
    .order('id')
    .limit(8);
  if (featured.error) fail('products', featured.error);
  if (featured.data && featured.data.length) return featured.data.map(mapProduct);

  const latest = await db
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .order('id', { ascending: false })
    .limit(8);
  if (latest.error) fail('products', latest.error);
  return (latest.data ?? []).map(mapProduct);
}

export type SortKey = '' | 'price_asc' | 'price_desc';

/** Catalog: search by name, filter by category, sort by price. */
export async function searchProducts(q: string, category: number | null, sort: SortKey): Promise<Product[]> {
  let query = createPublicClient().from('products').select(PRODUCT_SELECT);
  if (q) query = query.ilike('product_name', `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`);
  if (category) query = query.eq('category_id', category);
  const { data, error } = await query.limit(1000);
  if (error) fail('products', error);
  const list = (data ?? []).map(mapProduct);

  const byActive = (a: Product, b: Product) => Number(b.is_active) - Number(a.is_active);
  const byName = (a: Product, b: Product) => a.product_name.localeCompare(b.product_name);
  const nullsLast = (a: number | null, b: number | null) => Number(a === null) - Number(b === null);

  if (sort === 'price_asc') {
    return list.sort((a, b) => {
      const sa = sortPrice(a), sb = sortPrice(b);
      return byActive(a, b) || nullsLast(sa, sb) || (sa ?? 0) - (sb ?? 0) || byName(a, b);
    });
  }
  if (sort === 'price_desc') {
    return list.sort((a, b) => {
      const sa = sortPrice(a), sb = sortPrice(b);
      return byActive(a, b) || nullsLast(sa, sb) || (sb ?? 0) - (sa ?? 0) || byName(a, b);
    });
  }
  return list.sort((a, b) => byActive(a, b) || a.category_id - b.category_id || a.id - b.id);
}

export async function getProduct(id: number, db: SupabaseClient = createPublicClient()): Promise<Product | null> {
  const { data, error } = await db.from('products').select(PRODUCT_SELECT).eq('id', id).maybeSingle();
  if (error) fail('product', error);
  return data ? mapProduct(data) : null;
}

/** Up to 4 other products from the same category. */
export async function getRelatedProducts(p: Product): Promise<Product[]> {
  const { data, error } = await createPublicClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('category_id', p.category_id)
    .neq('id', p.id)
    .order('is_active', { ascending: false })
    .order('id')
    .limit(4);
  if (error) fail('products', error);
  return (data ?? []).map(mapProduct);
}
