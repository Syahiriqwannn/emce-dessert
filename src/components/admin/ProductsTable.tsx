'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  bulkProductStatusAction,
  deleteProductAction,
  duplicateProductAction,
  toggleProductAction,
} from '@/app/(admin)/admin/actions';
import ConfirmForm from './ConfirmForm';

export interface ProductRow {
  id: number;
  name: string;
  category_id: number;
  category: string;
  price: string;
  image: string;
  variations: number;
  addons: number;
  photos: number;
  active: boolean;
  featured: boolean;
}

/** Product list with live search + category / status filters. */
export default function ProductsTable({
  rows,
  categories,
}: {
  rows: ProductRow[];
  categories: { id: number; category_name: string }[];
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (p) =>
        (!needle || p.name.toLowerCase().includes(needle)) &&
        (!cat || String(p.category_id) === cat) &&
        (!status ||
          (status === 'active' && p.active) ||
          (status === 'soldout' && !p.active) ||
          (status === 'featured' && p.featured)),
    );
  }, [rows, q, cat, status]);

  const filtering = q !== '' || cat !== '' || status !== '';

  // Bulk select (only rows currently shown can be ticked via "select all")
  const [sel, setSel] = useState<number[]>([]);
  const shownIds = shown.map((p) => p.id);
  const allShownSel = shownIds.length > 0 && shownIds.every((id) => sel.includes(id));
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = () =>
    setSel((s) => (allShownSel ? s.filter((id) => !shownIds.includes(id)) : [...new Set([...s, ...shownIds])]));
  const selRows = rows.filter((p) => sel.includes(p.id));
  const bulk = (active: '1' | '0') => (
    <form action={bulkProductStatusAction}>
      <input type="hidden" name="ids" value={sel.join(',')} />
      <input type="hidden" name="active" value={active} />
      <button className={`btn btn-sm ${active === '1' ? 'btn-primary' : 'btn-soft'}`} type="submit">
        {active === '1' ? '✓ Mark available' : 'Mark sold out'}
      </button>
    </form>
  );

  return (
    <div className="card">
      <div className="card-head">
        <h2>
          All Products ({filtering ? `${shown.length} of ${rows.length}` : rows.length})
        </h2>
        <Link className="btn btn-primary btn-sm" href="/admin/products/new">+ Add Product</Link>
      </div>

      <div className="admin-filters">
        <input type="text" placeholder="Search by name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.category_name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="soldout">Sold out</option>
          <option value="featured">Featured</option>
        </select>
        {filtering && (
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setQ(''); setCat(''); setStatus(''); }}>
            Clear
          </button>
        )}
      </div>

      {sel.length > 0 && (
        <div className="bulk-bar" role="region" aria-label="Bulk actions">
          <strong>{sel.length} selected</strong>
          <span className="muted">
            ({selRows.filter((p) => p.active).length} available · {selRows.filter((p) => !p.active).length} sold out)
          </span>
          <div className="bulk-btns">
            {bulk('1')}
            {bulk('0')}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSel([])}>Clear</button>
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table className="responsive">
          <thead>
            <tr>
              <th className="sel-cell">
                <input type="checkbox" checked={allShownSel} onChange={toggleAll} aria-label="Select all shown products" />
              </th>
              <th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Options</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id} className={sel.includes(p.id) ? 'is-sel' : undefined}>
                <td className="sel-cell" data-label="Select">
                  <input type="checkbox" checked={sel.includes(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} />
                </td>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <td data-label="Image"><img className="thumb" src={p.image} alt="" /></td>
                <td data-label="Name">
                  <strong>{p.name}</strong>
                  {p.featured && <> <span className="badge star">★ Featured</span></>}
                </td>
                <td data-label="Category">{p.category}</td>
                <td data-label="Price">{p.price}</td>
                <td data-label="Options">
                  <small className="muted">
                    {p.variations} var · {p.addons} add-on · {p.photos + (p.image.endsWith('placeholder.svg') ? 0 : 1)} photo
                  </small>
                </td>
                <td data-label="Status">
                  <span className={`badge ${p.active ? 'on' : 'off'}`}>{p.active ? 'Active' : 'Sold out'}</span>
                </td>
                <td className="act-cell" data-label="Actions">
                  <div className="act-wrap">
                    <Link className="btn btn-outline btn-sm" href={`/admin/products/${p.id}/edit`}>Edit</Link>
                    <form action={toggleProductAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn btn-soft btn-sm" type="submit">{p.active ? 'Mark sold out' : 'Activate'}</button>
                    </form>
                    <form action={duplicateProductAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn btn-soft btn-sm" type="submit" title="Make a copy of this product">Duplicate</button>
                    </form>
                    <ConfirmForm action={deleteProductAction} message="Delete this product permanently?">
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn btn-danger btn-sm" type="submit">Delete</button>
                    </ConfirmForm>
                  </div>
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr><td colSpan={8} className="muted">No products match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
