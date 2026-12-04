'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  bulkProductStatusAction,
  deleteProductAction,
  duplicateProductAction,
  toggleProductAction,
} from '@/app/(admin)/admin/actions';
import ConfirmForm from './ConfirmForm';
import { formatDate, money } from '@/lib/format';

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
  /** Extra details for the read-only quick view */
  detail: {
    description: string;
    variationList: { name: string; price: number }[];
    addonList: { name: string; price: number }[];
    gallery: string[];
    created: string;
    updated: string;
  };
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
  const [viewId, setViewId] = useState<number | null>(null);
  const viewing = rows.find((p) => p.id === viewId) ?? null;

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
        <table className="responsive products-table">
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
              <tr
                key={p.id}
                className={sel.includes(p.id) ? 'is-sel' : undefined}
                tabIndex={0}
                aria-label={`View ${p.name}`}
                onClick={(e) => {
                  // Checkboxes, links, buttons and the ⋮ menu keep their own behaviour
                  if ((e.target as HTMLElement).closest('a,button,input,label,form,.row-menu')) return;
                  setViewId(p.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.target === e.currentTarget) setViewId(p.id);
                }}
              >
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
                  <RowMenu p={p} onView={() => setViewId(p.id)} />
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr><td colSpan={8} className="muted">No products match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {viewing && <ProductQuickView p={viewing} onClose={() => setViewId(null)} />}
    </div>
  );
}

/** ⋮ menu with the row's actions (fixed-position so the table's scroll box doesn't clip it). */
function RowMenu({ p, onView }: { p: ProductRow; onView: () => void }) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    menuRef.current?.querySelector<HTMLElement>('.row-menu-item')?.focus();
    const close = () => setPos(null);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !btnRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      btnRef.current?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [pos]);

  const toggle = () => {
    if (pos) return setPos(null);
    const r = btnRef.current!.getBoundingClientRect();
    const menuH = 200; // open upwards when there's no room below
    const top = r.bottom + menuH > window.innerHeight ? Math.max(8, r.top - menuH) : r.bottom + 4;
    setPos({ top, right: Math.max(8, window.innerWidth - r.right) });
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="row-menu-btn"
        aria-label={`Actions for ${p.name}`}
        aria-haspopup="menu"
        aria-expanded={!!pos}
        onClick={toggle}
      >
        {/* MoreVertical */}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>
      {pos && (
        <div ref={menuRef} className="row-menu" role="menu" style={{ top: pos.top, right: pos.right }}>
          <button type="button" role="menuitem" className="row-menu-item" onClick={() => { setPos(null); onView(); }}>
            View details
          </button>
          <Link role="menuitem" className="row-menu-item" href={`/admin/products/${p.id}/edit`}>Edit</Link>
          <form action={toggleProductAction}>
            <input type="hidden" name="id" value={p.id} />
            <button role="menuitem" className="row-menu-item" type="submit">{p.active ? 'Mark sold out' : 'Activate'}</button>
          </form>
          <form action={duplicateProductAction}>
            <input type="hidden" name="id" value={p.id} />
            <button role="menuitem" className="row-menu-item" type="submit" title="Make a copy of this product">Duplicate</button>
          </form>
          <ConfirmForm action={deleteProductAction} message="Delete this product permanently?">
            <input type="hidden" name="id" value={p.id} />
            <button role="menuitem" className="row-menu-item danger" type="submit">Delete</button>
          </ConfirmForm>
        </div>
      )}
    </>
  );
}

/** Read-only product details (same modal styling as the Orders detail view). */
function ProductQuickView({ p, onClose }: { p: ProductRow; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const d = p.detail;
  return (
    <div className="ob-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ob-modal pv-modal" role="dialog" aria-modal="true" aria-labelledby="pv-title">
        <header className="ob-m-head">
          <div className="ob-m-title">
            <h2 id="pv-title" className="pv-title">{p.name}</h2>
            <span className={`badge ${p.active ? 'on' : 'off'}`}>{p.active ? 'Active' : 'Sold out'}</span>
            {p.featured && <span className="badge star">★ Featured</span>}
          </div>
          <button type="button" className="ob-close" onClick={onClose} aria-label="Close" autoFocus>✕</button>
        </header>
        <div className="ob-m-body">
          <div className="pv-body">
            <div className="pv-top">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt="" />
              <dl className="pv-facts">
                <dt>Category</dt><dd>{p.category}</dd>
                <dt>Price</dt><dd>{p.price}</dd>
                <dt>Status</dt><dd>{p.active ? 'Available' : 'Sold out'}</dd>
                <dt>Featured</dt><dd>{p.featured ? 'Yes (shown on homepage)' : 'No'}</dd>
                <dt>Created</dt><dd>{formatDate(d.created)}</dd>
                <dt>Updated</dt><dd>{formatDate(d.updated)}</dd>
              </dl>
            </div>
            <section>
              <h3 className="ob-kicker">Description</h3>
              <p className="pv-desc">{d.description || <span className="muted">No description.</span>}</p>
            </section>
            <section>
              <h3 className="ob-kicker">Variations ({d.variationList.length})</h3>
              {d.variationList.length ? (
                <ul className="pv-list">
                  {d.variationList.map((v, i) => <li key={i}><span>{v.name}</span><span>{money(v.price)}</span></li>)}
                </ul>
              ) : <p className="muted">None</p>}
            </section>
            <section>
              <h3 className="ob-kicker">Add-ons ({d.addonList.length})</h3>
              {d.addonList.length ? (
                <ul className="pv-list">
                  {d.addonList.map((a, i) => <li key={i}><span>{a.name}</span><span>+ {money(a.price)}</span></li>)}
                </ul>
              ) : <p className="muted">None</p>}
            </section>
            {d.gallery.length > 0 && (
              <section>
                <h3 className="ob-kicker">More photos ({d.gallery.length})</h3>
                <div className="pv-gallery">
                  {d.gallery.map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={src} alt="" />
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
