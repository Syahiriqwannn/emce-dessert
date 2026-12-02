import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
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
  }));

  return (
    <>
      <Flash flash={flashFrom(sp)} />

      <ProductsTable rows={rows} categories={(catRes.data ?? []).map((c) => ({ ...c, id: Number(c.id) }))} />

    </>
  );
}
