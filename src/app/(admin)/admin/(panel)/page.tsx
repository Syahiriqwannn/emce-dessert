import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { fail, mapProduct, PRODUCT_SELECT } from '@/lib/data';
import { formatDate, priceLabel, productImage } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const { supabase } = await requireAdmin();
  const head = { count: 'exact' as const, head: true };

  const [total, cats, active, inactive, recent] = await Promise.all([
    supabase.from('products').select('id', head),
    supabase.from('categories').select('id', head),
    supabase.from('products').select('id', head).eq('is_active', true),
    supabase.from('products').select('id', head).eq('is_active', false),
    supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(6),
  ]);
  if (recent.error) fail('products', recent.error);

  const stats: [string, number, string][] = [
    ['Total Products', total.count ?? 0, '🍰'],
    ['Total Categories', cats.count ?? 0, '🗂️'],
    ['Active Products', active.count ?? 0, '✅'],
    ['Inactive Products', inactive.count ?? 0, '⏸️'],
  ];
  const products = (recent.data ?? []).map(mapProduct);

  return (
    <>
      <div className="stats">
        {stats.map(([label, n, icon]) => (
          <div className="stat-card" key={label}>
            <span className="stat-icon">{icon}</span>
            <div><div className="stat-num">{n}</div><div className="stat-label">{label}</div></div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Recently Added Products</h2>
          <Link className="btn btn-primary btn-sm" href="/admin/products/new">+ Add Product</Link>
        </div>
        <div className="table-wrap">
          <table className="responsive">
            <thead><tr><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Status</th><th>Added</th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <td data-label="Image"><img className="thumb" src={productImage(p.image)} alt="" /></td>
                  <td data-label="Name"><Link href={`/admin/products/${p.id}/edit`}>{p.product_name}</Link></td>
                  <td data-label="Category">{p.category_name}</td>
                  <td data-label="Price">{priceLabel(p)}</td>
                  <td data-label="Status"><span className={`badge ${p.is_active ? 'on' : 'off'}`}>{p.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td data-label="Added">{formatDate(p.created_at)}</td>
                </tr>
              ))}
              {!products.length && <tr><td colSpan={6} className="muted">No products yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
