'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { bulkOrdersAction, deleteOrderAction, updateOrderStatusAction } from '@/app/(admin)/admin/actions';
import { money } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';

export interface BoardItem {
  id: number;
  name: string;
  variation: string | null;
  addons: string | null;
  unitPrice: number | null;
  qty: number;
  image: string;
}

export interface BoardOrder {
  id: number;
  createdAt: string;
  customer: string;
  phone: string | null; // digits with country code, e.g. 60123456789
  address: string | null;
  method: 'pickup' | 'delivery';
  area: string | null;
  wantedDate: string | null;
  wantedTime: string | null;
  note: string | null;
  lang: string | null;
  subtotal: number;
  codFee: number;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
  onRequest: boolean;
  status: OrderStatus;
  items: BoardItem[];
}

const STATUSES: { key: OrderStatus; label: string }[] = [
  { key: 'new', label: 'New' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];
const statusLabel = (s: OrderStatus) => STATUSES.find((x) => x.key === s)?.label ?? s;

/** Progress steps shown in the detail modal (cancelled is shown separately). */
const STEPS: { key: OrderStatus; label: string; icon: string }[] = [
  { key: 'new', label: 'Received', icon: '🧾' },
  { key: 'confirmed', label: 'Confirmed', icon: '👩‍🍳' },
  { key: 'completed', label: 'Completed', icon: '📦' },
];

const TZ = 'Asia/Kuala_Lumpur';
const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }).format(new Date(iso));
const fmtDayTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ,
  }).format(new Date(iso));
/** wanted_date is a plain yyyy-mm-dd (no time zone). */
const fmtWanted = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, day)),
  );
};

const grandTotal = (o: BoardOrder) => o.subtotal + o.codFee;
const methodLabel = (o: BoardOrder) => (o.method === 'delivery' ? 'Delivery' : 'Self-pickup');
/** 60123456789 -> +60 12-345 6789 (Malaysian numbers); other numbers just get a +. */
const fmtPhone = (p: string) => {
  const m = /^60(1\d)(\d{3,4})(\d{4})$/.exec(p);
  return m ? `+60 ${m[1]}-${m[2]} ${m[3]}` : `+${p}`;
};
const locationText = (o: BoardOrder) => {
  if (o.method !== 'delivery') return 'Self-pickup at shop';
  if (o.address) return o.address.replace(/\s*\n\s*/g, ', ');
  const parts: string[] = [];
  if (o.area) parts.push(o.area);
  if (o.lat != null && o.lng != null) {
    parts.push(`Pinned location${o.distanceKm != null ? ` · ${o.distanceKm.toFixed(1)} km` : ''}`);
  }
  return parts.join(' · ') || 'No location pinned';
};
const mapsUrl = (o: BoardOrder) =>
  o.lat != null && o.lng != null ? `https://www.google.com/maps?q=${o.lat},${o.lng}` : null;

/** Download the visible orders as a CSV file (opens in Excel). */
function exportCsv(rows: BoardOrder[]) {
  const head = ['Order ID', 'Received', 'Customer', 'Phone', 'Method', 'Address', 'Map link', 'Wanted date', 'Items',
    'Subtotal (RM)', 'COD fee (RM)', 'Total (RM)', 'Price on request', 'Status', 'Note'];
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((o) => [
    o.id,
    fmtDayTime(o.createdAt),
    o.customer,
    o.phone ? fmtPhone(o.phone) : '',
    methodLabel(o),
    o.method === 'delivery' ? o.address ?? o.area ?? '' : '',
    mapsUrl(o) ?? '',
    o.wantedDate ? `${o.wantedDate}${o.wantedTime ? ` ${o.wantedTime}` : ''}` : '',
    o.items.map((it) => `${it.qty}x ${it.name}${it.variation ? ` (${it.variation})` : ''}${it.addons ? ` + ${it.addons}` : ''}`).join('; '),
    o.subtotal.toFixed(2),
    o.codFee.toFixed(2),
    grandTotal(o).toFixed(2),
    o.onRequest ? 'Yes' : 'No',
    statusLabel(o.status),
    o.note ?? '',
  ].map(cell).join(','));
  const csv = '﻿' + [head.map(cell).join(','), ...lines].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`ob-badge ob-st-${status}`}>{statusLabel(status)}</span>;
}

function MethodBadge({ o }: { o: BoardOrder }) {
  return <span className={`ob-chip ob-m-${o.method}`}>{methodLabel(o)}</span>;
}

/** Orders table (search, filters, select, CSV) + detail modal. */
export default function OrdersBoard({
  orders,
  counts,
  filter,
}: {
  orders: BoardOrder[];
  counts: Record<string, number>;
  filter: OrderStatus | null;
}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [method, setMethod] = useState<'' | 'pickup' | 'delivery'>('');
  const [selecting, setSelecting] = useState(false);
  const [picked, setSel] = useState<number[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [refreshing, startRefresh] = useTransition(); // true until the refreshed data has arrived

  const back = filter ? `/admin/orders?status=${filter}` : '/admin/orders';
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/^#/, '');
    // phone search ignores spaces/dashes and a leading 0 / +60
    const digits = needle.replace(/\D/g, '').replace(/^(60|0)/, '');
    return orders.filter((o) => {
      if (method && o.method !== method) return false;
      if (!needle) return true;
      return (
        String(o.id).includes(needle) ||
        o.customer.toLowerCase().includes(needle) ||
        (digits.length >= 3 && (o.phone ?? '').includes(digits)) ||
        (o.address ?? '').toLowerCase().includes(needle) ||
        (o.area ?? '').toLowerCase().includes(needle) ||
        (o.note ?? '').toLowerCase().includes(needle)
      );
    });
  }, [orders, q, method]);

  // Selected orders that still exist (deleted ones drop out after a save / refresh)
  const sel = useMemo(() => {
    const ids = new Set(orders.map((o) => o.id));
    return picked.filter((id) => ids.has(id));
  }, [orders, picked]);

  const open = orders.find((o) => o.id === openId) ?? null;

  const changeStatusFilter = (v: string) => {
    router.push(v ? `/admin/orders?status=${v}` : '/admin/orders');
  };

  const visibleIds = rows.map((o) => o.id);
  const allSel = visibleIds.length > 0 && visibleIds.every((id) => sel.includes(id));
  const toggleAll = () => setSel(allSel ? sel.filter((id) => !visibleIds.includes(id)) : [...new Set([...sel, ...visibleIds])]);
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="ob">
      <div className="ob-search">
        <span aria-hidden>🔍</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by customer name, phone, order ID, address or note"
          aria-label="Search orders"
        />
      </div>

      <div className="ob-toolbar">
        <div className="ob-filters">
          <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} aria-label="Method">
            <option value="">All methods</option>
            <option value="pickup">Self-pickup</option>
            <option value="delivery">Delivery</option>
          </select>
          <select value={filter ?? ''} onChange={(e) => changeStatusFilter(e.target.value)} aria-label="Order status">
            <option value="">All order statuses ({all})</option>
            {STATUSES.map((s) => (
              <option key={s.key} value={s.key}>{s.label} ({counts[s.key] ?? 0})</option>
            ))}
          </select>
        </div>
        <div className="ob-actions">
          <button
            type="button"
            className="ob-btn ob-icon"
            title="Refresh"
            aria-label="Refresh"
            onClick={() => {
              startRefresh(() => router.refresh());
            }}
          >
            <span className={refreshing ? 'ob-spin' : ''}>⟳</span>
          </button>
          <button
            type="button"
            className={`ob-btn${selecting ? ' on' : ''}`}
            onClick={() => {
              setSelecting((s) => !s);
              setSel([]);
            }}
          >
            ☑ {selecting ? 'Done' : 'Select'}
          </button>
          <button type="button" className="ob-btn" onClick={() => exportCsv(rows)} disabled={!rows.length}>
            ⬇ Export CSV
          </button>
        </div>
      </div>

      {selecting && (
        <div className="ob-bulk">
          <strong>{sel.length} selected</strong>
          <form action={bulkOrdersAction} className="ob-bulk-form">
            <input type="hidden" name="ids" value={sel.join(',')} />
            <input type="hidden" name="back" value={back} />
            <input type="hidden" name="op" value="status" />
            <select name="status" defaultValue="confirmed" aria-label="New status">
              {STATUSES.map((s) => <option key={s.key} value={s.key}>Mark as {s.label}</option>)}
            </select>
            <button className="ob-btn ob-primary" type="submit" disabled={!sel.length}>Apply</button>
          </form>
          <form
            action={bulkOrdersAction}
            onSubmit={(e) => {
              if (!confirm(`Delete ${sel.length} order(s)? This cannot be undone.`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="ids" value={sel.join(',')} />
            <input type="hidden" name="back" value={back} />
            <input type="hidden" name="op" value="delete" />
            <button className="ob-btn ob-danger" type="submit" disabled={!sel.length}>Delete</button>
          </form>
        </div>
      )}

      <div className="ob-table-wrap">
        {!rows.length ? (
          <p className="ob-empty">
            {orders.length
              ? 'No orders match your search.'
              : 'No orders here yet. Orders appear when customers press "Order via WhatsApp" in the cart.'}
          </p>
        ) : (
          <table className="ob-table">
            <thead>
              <tr>
                {selecting && (
                  <th className="ob-check">
                    <input type="checkbox" checked={allSel} onChange={toggleAll} aria-label="Select all" />
                  </th>
                )}
                <th>Order ID</th>
                <th>Customer</th>
                <th>Method</th>
                <th>Delivery address</th>
                <th>Wanted date</th>
                <th>Received</th>
                <th>Order status</th>
                <th className="ob-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr
                  key={o.id}
                  className={`${sel.includes(o.id) ? 'is-sel' : ''}${o.status === 'cancelled' ? ' is-cancelled' : ''}`}
                  onClick={() => (selecting ? toggle(o.id) : setOpenId(o.id))}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    if (selecting) toggle(o.id);
                    else setOpenId(o.id);
                  }}
                >
                  {selecting && (
                    <td className="ob-check" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={sel.includes(o.id)} onChange={() => toggle(o.id)} aria-label={`Select order ${o.id}`} />
                    </td>
                  )}
                  <td className="ob-id">
                    #{o.id}
                    {o.status === 'new' && <span className="ob-dot" title="New order" />}
                  </td>
                  <td className="ob-strong">{o.customer}</td>
                  <td><MethodBadge o={o} /></td>
                  <td className="ob-addr" title={locationText(o)}>{locationText(o)}</td>
                  <td className="ob-muted">{o.wantedDate ? fmtWanted(o.wantedDate) : '—'}</td>
                  <td className="ob-muted">{fmtDay(o.createdAt)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="ob-right ob-strong">
                    {money(grandTotal(o))}
                    {o.onRequest && <small className="ob-muted" title="Excludes price-on-request items"> *</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {rows.some((o) => o.onRequest) && <p className="hint">* Total excludes price-on-request items.</p>}

      {open && <OrderModal key={open.id} o={open} back={back} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function OrderModal({ o, back, onClose }: { o: BoardOrder; back: string; onClose: () => void }) {
  const [status, setStatus] = useState<OrderStatus>(o.status);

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

  const stepIdx = STEPS.findIndex((s) => s.key === o.status);
  const map = mapsUrl(o);

  return (
    <div className="ob-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ob-modal" role="dialog" aria-modal="true" aria-labelledby="ob-modal-title">
        <header className="ob-m-head">
          <div>
            <div className="ob-m-title">
              <h2 id="ob-modal-title">Order #{o.id}</h2>
              <MethodBadge o={o} />
              <StatusBadge status={o.status} />
            </div>
            <small className="ob-muted">Received {fmtDayTime(o.createdAt)} · Website</small>
          </div>
          <button type="button" className="ob-close" onClick={onClose} aria-label="Close">✕</button>
        </header>

        <div className="ob-m-body">
          {o.status === 'cancelled' ? (
            <div className="ob-cancelled">✕ This order was cancelled.</div>
          ) : (
            <ol className="ob-steps">
              {STEPS.map((s, i) => {
                const state = i < stepIdx || o.status === 'completed' ? 'done' : i === stepIdx ? 'current' : 'todo';
                return (
                  <li key={s.key} className={`ob-step is-${state}`}>
                    <span className="ob-step-dot">{state === 'done' ? '✓' : s.icon}</span>
                    <strong>{s.label}</strong>
                    <small>
                      {i === 0
                        ? fmtDayTime(o.createdAt)
                        : state === 'done'
                          ? 'Done'
                          : state === 'current'
                            ? 'Current'
                            : 'Not yet'}
                    </small>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="ob-m-grid">
            <section>
              <h3 className="ob-kicker">Items</h3>
              <ul className="ob-items">
                {o.items.map((it) => (
                  <li key={it.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.image} alt="" />
                    <div className="ob-item-info">
                      <strong>{it.name}</strong>
                      {(it.variation || it.addons) && (
                        <span className="ob-muted">
                          {[it.variation, it.addons ? `+ ${it.addons}` : null].filter(Boolean).join(' · ')}
                        </span>
                      )}
                      <span className="ob-muted">
                        Quantity {it.qty}
                        {it.unitPrice !== null && it.qty > 1 ? ` × ${money(it.unitPrice)}` : ''}
                      </span>
                    </div>
                    <span className="ob-item-price">
                      {it.unitPrice === null ? <em className="ob-muted">On request</em> : money(it.unitPrice * it.qty)}
                    </span>
                  </li>
                ))}
              </ul>
              <dl className="ob-sum">
                <div><dt>Subtotal</dt><dd>{money(o.subtotal)}</dd></div>
                {o.method === 'delivery' && (
                  <div>
                    <dt>COD delivery fee{o.distanceKm != null ? ` (${o.distanceKm.toFixed(1)} km)` : ''}</dt>
                    <dd>{o.codFee > 0 ? money(o.codFee) : '—'}</dd>
                  </div>
                )}
                <div className="ob-sum-total">
                  <dt>Total{o.onRequest ? ' (excl. price-on-request items)' : ''}</dt>
                  <dd>{money(grandTotal(o))}</dd>
                </div>
              </dl>
            </section>

            <aside className="ob-side">
              <div className="ob-panel">
                <h3 className="ob-kicker">👤 Customer</h3>
                <p className="ob-strong">{o.customer}</p>
                {o.phone ? (
                  <p>
                    📞 <a className="ob-link" href={`tel:+${o.phone}`}>{fmtPhone(o.phone)}</a>
                    {' · '}
                    <a className="ob-link" href={`https://wa.me/${o.phone}`} target="_blank" rel="noopener">WhatsApp</a>
                  </p>
                ) : (
                  <p className="ob-muted">💬 Contact via WhatsApp chat</p>
                )}
                <p className="ob-muted">🌐 Source: Website{o.lang ? ` (${o.lang === 'en' ? 'English' : 'Bahasa Melayu'})` : ''}</p>
              </div>

              <div className="ob-panel">
                <h3 className="ob-kicker">{o.method === 'delivery' ? '📍 Delivery' : '🏪 Self-pickup'}</h3>
                <p className="ob-strong">{o.customer}</p>
                {o.method === 'delivery' ? (
                  <>
                    {o.address && <p className="ob-address">{o.address}</p>}
                    {o.area && <p>{o.area}</p>}
                    {o.phone && <p className="ob-muted">{fmtPhone(o.phone)}</p>}
                    {map ? (
                      <a className="ob-link" href={map} target="_blank" rel="noopener">
                        Open pinned location in Google Maps
                        {o.distanceKm != null ? ` · ${o.distanceKm.toFixed(1)} km` : ''}
                      </a>
                    ) : (
                      <p className="ob-muted">No location pinned.</p>
                    )}
                  </>
                ) : (
                  <p className="ob-muted">Customer collects the order at the shop.</p>
                )}
                <p className="ob-muted">
                  📅 Wanted: {o.wantedDate ? fmtWanted(o.wantedDate) : '—'}
                  {o.wantedTime ? ` · ${o.wantedTime}` : ''}
                </p>
              </div>

              {o.note && (
                <div className="ob-panel ob-note">
                  <h3 className="ob-kicker">📝 Note</h3>
                  <p>{o.note}</p>
                </div>
              )}
            </aside>
          </div>
        </div>

        <footer className="ob-m-foot">
          <form action={updateOrderStatusAction} className="ob-status-form" id={`ob-status-${o.id}`}>
            <input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="back" value={back} />
            <label>
              <span className="ob-kicker">Update status</span>
              <select name="status" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
                {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </label>
          </form>
          <div className="ob-foot-btns">
            <form
              action={deleteOrderAction}
              onSubmit={(e) => {
                if (!confirm(`Delete order #${o.id}?`)) e.preventDefault();
              }}
            >
              <input type="hidden" name="id" value={o.id} />
              <button className="ob-btn ob-danger" type="submit">Delete</button>
            </form>
            <button type="button" className="ob-btn" onClick={onClose}>Cancel</button>
            <button
              type="submit"
              form={`ob-status-${o.id}`}
              className="ob-btn ob-primary"
              disabled={status === o.status}
            >
              Save
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
