import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
import FeaturedOrder, { type FeaturedItem } from '@/components/admin/FeaturedOrder';
import ProductsTable, { type ProductRow } from '@/components/admin/ProductsTable';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail, mapProduct, PRODUCT_SELECT } from '@/lib/data';
import { priceLabel, productImage } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Products' };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Product list (search / filter), activate, duplicate, delete. */
export default async function AdminProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const [prodRes, catRes] = await Promise.all([
    supabase.from('products').select(PRODUCT_SELECT).order('category_id').order('id'),
    supabase.from('categories').select('id, category_name').order('id'),
  ]);
  if (prodRes.error) fail('products', prodRes.error);
  const products = (prodRes.data ?? []).map(mapProduct);

  const rows: ProductRow[] = products.map((p) => ({
    id: p.id,
    name: p.product_name,
    category_id: p.category_id,
    category: p.category_name,
    price: priceLabel(p),
    image: productImage(p.image),
    variations: p.variations.length,
    addons: p.addons.length,
    photos: p.images.length,
    active: p.is_active,
    featured: p.is_featured,
    detail: {
      description: p.description ?? '',
      variationList: p.variations.map((v) => ({ name: v.variation_name, price: Number(v.variation_price) })),
      addonList: p.addons.map((a) => ({ name: a.addon_name, price: Number(a.addon_price) })),
      gallery: p.images.map((g) => productImage(g.image)),
      created: p.created_at,
      updated: p.updated_at,
    },
  }));

  // Featured products in homepage order (same sort as getFeaturedProducts)
  const featured: FeaturedItem[] = products
    .filter((p) => p.is_featured)
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
    .map((p) => ({ id: p.id, name: p.product_name, image: productImage(p.image), active: p.is_active }));

  return (
    <>
      <Flash flash={flashFrom(sp)} />

      {/* key: start fresh after a save so the list shows the saved order */}
      <FeaturedOrder key={featured.map((x) => x.id).join(',')} items={featured} />

      <ProductsTable rows={rows} categories={(catRes.data ?? []).map((c) => ({ ...c, id: Number(c.id) }))} />

    </>
  );
}
