import type { Metadata } from 'next';
import ProductForm from '@/components/admin/ProductForm';
import { requireAdmin } from '@/lib/admin';
import { validId } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Add Product' };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AddProductPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data: categories } = await supabase.from('categories').select('id, category_name').order('category_name');
  const preselect = validId(sp.category);

  return (
    <ProductForm
      categories={categories ?? []}
      productId={null}
      initial={{
        product_name: '',
        category_id: preselect ? String(preselect) : '',
        description: '',
        price: '',
        price_type: 'fixed',
        is_active: true,
        is_featured: false,
        image: null,
        variations: [],
        addons: [],
        gallery: [],
        galleryAdd: [],
        galleryRemove: [],
      }}
    />
  );
}
