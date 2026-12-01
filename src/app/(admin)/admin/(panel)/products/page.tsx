import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
import ProductsTable, { type ProductRow } from '@/components/admin/ProductsTable';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail, mapProduct, PRODUCT_SELECT } from '@/lib/data';
import { priceLabel, productImage } from '@/lib/format';
import { moveFeaturedAction } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Products' };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Product list (search / filter), featured order, activate, duplicate, delete. */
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

  const featured = products
    .filter((p) => p.is_featured)
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  return (
    <>
      <Flash flash={flashFrom(sp)} />

      <ProductsTable rows={rows} categories={(catRes.data ?? []).map((c) => ({ ...c, id: Number(c.id) }))} />

      <div className="card" id="featured">
        <div className="card-head"><h2>Homepage Featured Order</h2></div>
        <p className="hint">
          The homepage shows the first 8 featured products in this order. Use ↑ / ↓ to rearrange.
          To add or remove a product here, edit it and change &quot;Featured Product&quot;.
        </p>
        {featured.length ? (
          <ol className="featured-list">
            {featured.map((p, i) => (
              <li key={p.id} className={i >= 8 ? 'muted' : ''}>
                <span className="fl-pos">{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="thumb" src={productImage(p.image)} alt="" />
                <span className="fl-name">
                  {p.product_name}
                  {!p.is_active && <> <span className="badge off">Sold out</span></>}
                  {i >= 8 && <> <small>(not shown, only first 8)</small></>}
                </span>
                <span className="fl-btns">
                  <form action={moveFeaturedAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="dir" value="up" />
                    <button className="btn btn-soft btn-sm" type="submit" disabled={i === 0} aria-label="Move up">↑</button>
                  </form>
                  <form action={moveFeaturedAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="dir" value="down" />
                    <button className="btn btn-soft btn-sm" type="submit" disabled={i === featured.length - 1} aria-label="Move down">↓</button>
                  </form>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">No featured products yet.</p>
        )}
      </div>
    </>
  );
}
