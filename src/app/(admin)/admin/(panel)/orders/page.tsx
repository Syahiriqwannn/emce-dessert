import type { Metadata } from 'next';
import Link from 'next/link';
import ConfirmForm from '@/components/admin/ConfirmForm';
import Flash from '@/components/admin/Flash';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail } from '@/lib/data';
import { formatDate, money } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';
import { deleteOrderAction, updateOrderStatusAction } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Orders' };

type SP = Promise<Record<string, string | string[] | undefined>>;

const STATUSES: { key: OrderStatus; label: string; badge: string }[] = [
  { key: 'new', label: 'New', badge: 'star' },
  { key: 'confirmed', label: 'Confirmed', badge: 'on' },
  { key: 'completed', label: 'Completed', badge: 'done' },
  { key: 'cancelled', label: 'Cancelled', badge: 'off' },
];

interface OrderRow {
  id: number;
  created_at: string;
  customer_name: string;
  method: 'pickup' | 'delivery';
  area: string | null;
  wanted_date: string | null;
  wanted_time: string | null;
  note: string | null;
  total: number;
  lat?: number | null;
  lng?: number | null;
  distance_km?: number | null;
  cod_fee?: number | null;
  has_price_on_request: boolean;
  status: OrderStatus;
  order_items: {
    id: number;
    product_name: string;
    variation_name: string | null;
    addons: string | null;
    unit_price: number | null;
    qty: number;
  }[];
}

const received = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kuala_Lumpur',
  }).format(new Date(iso));

/** Orders saved from the cart, newest first. Filter by status, change status, delete. */
export default async function AdminOrdersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const filter = STATUSES.find((s) => s.key === sp.status)?.key ?? null;

  let query = supabase
    .from('orders')
    .select('*, order_items(id, product_name, variation_name, addons, unit_price, qty)')
    .order('created_at', { ascending: false })
    .limit(200);
  if (filter) query = query.eq('status', filter);

  const [ordersRes, countsRes] = await Promise.all([query, supabase.from('orders').select('status')]);
  if (ordersRes.error) fail('orders', ordersRes.error);
  const orders = (ordersRes.data ?? []) as OrderRow[];

  const counts: Record<string, number> = {};
  for (const r of countsRes.data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const back = filter ? `/admin/orders?status=${filter}` : '/admin/orders';

  return (
    <>
      <Flash flash={flashFrom(sp)} />

      <div className="tabs">
        <Link className={!filter ? 'on' : ''} href="/admin/orders">All ({all})</Link>
        {STATUSES.map((s) => (
          <Link key={s.key} className={filter === s.key ? 'on' : ''} href={`/admin/orders?status=${s.key}`}>
            {s.label} ({counts[s.key] ?? 0})
          </Link>
        ))}
      </div>

      {!orders.length ? (
        <div className="card"><p className="muted">No orders here yet. Orders appear when customers press &quot;Order via WhatsApp&quot; in the cart.</p></div>
      ) : (
        <div className="orders">
          {orders.map((o) => {
            const st = STATUSES.find((s) => s.key === o.status)!;
            return (
              <div key={o.id} className={`card order-card status-${o.status}`}>
                <div className="order-head">
                  <div>
                    <h2>#{o.id} · {o.customer_name}</h2>
                    <small className="muted">Received {received(o.created_at)}</small>
                  </div>
                  <span className={`badge ${st.badge}`}>{st.label}</span>
                </div>

                <div className="order-meta">
                  <span>{o.method === 'delivery' ? `🛵 Delivery${o.area ? ` · ${o.area}` : ''}` : '🏪 Self-pickup'}</span>
                  {o.wanted_date && (
                    <span>📅 {formatDate(o.wanted_date)}{o.wanted_time ? ` · ${o.wanted_time}` : ''}</span>
                  )}
                  {o.lat != null && o.lng != null && (
                    <a href={`https://www.google.com/maps?q=${o.lat},${o.lng}`} target="_blank" rel="noopener">
                      📍 Pinned location{o.distance_km != null ? ` · ${Number(o.distance_km).toFixed(1)} km` : ''}
                    </a>
                  )}
                </div>

                <ul className="order-items">
                  {[...o.order_items].sort((a, b) => a.id - b.id).map((it) => (
                    <li key={it.id}>
                      <span>
                        {it.qty}× <strong>{it.product_name}</strong>
                        {it.variation_name && <> ({it.variation_name})</>}
                        {it.addons && <small className="muted"> + {it.addons}</small>}
                      </span>
                      <span>{it.unit_price === null ? 'On request' : money(Number(it.unit_price) * it.qty)}</span>
                    </li>
                  ))}
                </ul>
                {Number(o.cod_fee) > 0 ? (
                  <>
                    <div className="order-total order-sub"><span>Items</span><span>{money(Number(o.total))}</span></div>
                    <div className="order-total order-sub">
                      <span>COD delivery fee{o.distance_km != null ? ` (${Number(o.distance_km).toFixed(1)} km)` : ''}</span>
                      <span>{money(Number(o.cod_fee))}</span>
                    </div>
                    <div className="order-total">
                      <span>Total{o.has_price_on_request ? ' (excl. price-on-request items)' : ''}</span>
                      <strong>{money(Number(o.total) + Number(o.cod_fee))}</strong>
                    </div>
                  </>
                ) : (
                  <div className="order-total">
                    <span>Total{o.has_price_on_request ? ' (excl. price-on-request items)' : ''}{o.method === 'delivery' ? ' + delivery fee' : ''}</span>
                    <strong>{money(Number(o.total))}</strong>
                  </div>
                )}
                {o.note && <p className="order-note">📝 {o.note}</p>}

                <div className="order-actions">
                  <form action={updateOrderStatusAction} className="status-form">
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="back" value={back} />
                    <select name="status" defaultValue={o.status} aria-label="Status">
                      {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                    <button className="btn btn-primary btn-sm" type="submit">Update</button>
                  </form>
                  <ConfirmForm action={deleteOrderAction} message={`Delete order #${o.id}?`}>
                    <input type="hidden" name="id" value={o.id} />
                    <button className="btn btn-danger btn-sm" type="submit">Delete</button>
                  </ConfirmForm>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
