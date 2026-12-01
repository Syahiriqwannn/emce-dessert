import type { Metadata } from 'next';
import Link from 'next/link';
import ConfirmForm from '@/components/admin/ConfirmForm';
import Flash from '@/components/admin/Flash';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail, mapProduct, PRODUCT_SELECT } from '@/lib/data';
import { priceLabel, productImage } from '@/lib/format';
import { deleteProductAction, toggleProductAction } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Products' };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Product list: activate/deactivate, delete, link to add/edit. */
export default async function AdminProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .order('category_id')
    .order('id');
  if (error) fail('products', error);
  const products = (data ?? []).map(mapProduct);

  return (
    <>
      <Flash flash={flashFrom(sp)} />
      <div className="card">
        <div className="card-head">
          <h2>All Products ({products.length})</h2>
          <Link className="btn btn-primary btn-sm" href="/admin/products/new">+ Add Product</Link>
        </div>
        <div className="table-wrap">
          <table className="responsive">
            <thead>
              <tr><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Variations</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <td data-label="Image"><img className="thumb" src={productImage(p.image)} alt="" /></td>
                  <td data-label="Name">
                    <strong>{p.product_name}</strong>
                    {p.is_featured && <> <span className="badge star">★ Featured</span></>}
                  </td>
                  <td data-label="Category">{p.category_name}</td>
                  <td data-label="Price">{priceLabel(p)}</td>
                  <td data-label="Variations">{p.variations.length}</td>
                  <td data-label="Status">
                    <span className={`badge ${p.is_active ? 'on' : 'off'}`}>{p.is_active ? 'Active' : 'Inactive'}</span>
                  </td>
                  <td className="act-cell" data-label="Actions">
                    <div className="act-wrap">
                      <Link className="btn btn-outline btn-sm" href={`/admin/products/${p.id}/edit`}>Edit</Link>
                      <form action={toggleProductAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn btn-soft btn-sm" type="submit">{p.is_active ? 'Deactivate' : 'Activate'}</button>
                      </form>
                      <ConfirmForm action={deleteProductAction} message="Delete this product permanently?">
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn btn-danger btn-sm" type="submit">Delete</button>
                      </ConfirmForm>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
