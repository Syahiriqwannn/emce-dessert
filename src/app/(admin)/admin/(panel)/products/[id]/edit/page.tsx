import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import ProductForm from '@/components/admin/ProductForm';
import { requireAdmin } from '@/lib/admin';
import { getProduct } from '@/lib/data';
import { validId } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Edit Product' };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const id = validId((await params).id);
  const { supabase } = await requireAdmin();
  const p = id ? await getProduct(id, supabase) : null;
  if (!p) redirect('/admin/products?err=product_not_found');

  const { data: categories } = await supabase.from('categories').select('id, category_name').order('category_name');

  return (
    <ProductForm
      categories={categories ?? []}
      productId={p.id}
      initial={{
        product_name: p.product_name,
        category_id: String(p.category_id),
        description: p.description ?? '',
        price: p.price === null ? '' : String(p.price),
        price_type: p.price_type,
        is_active: p.is_active,
        is_featured: p.is_featured,
        image: p.image,
        variations: p.variations.map((v) => ({ variation_name: v.variation_name, variation_price: String(v.variation_price) })),
        addons: p.addons.map((a) => ({ addon_name: a.addon_name, addon_price: String(a.addon_price) })),
      }}
    />
  );
}
