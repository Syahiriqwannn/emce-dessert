import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { fail, mapProduct, PRODUCT_SELECT } from '@/lib/data';
import { formatDate, money, priceLabel, productImage } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dashboard' };

const TZ = 'Asia/Kuala_Lumpur';
/** yyyy-mm-dd in Malaysian time */
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const dayLabel = (key: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${key}T00:00:00Z`),
  );

interface OrderLite {
  created_at: string;
  total: number;
  status: string;
  order_items: { product_name: string; qty: number }[];
}

/** The date `n` days before now (kept outside the component: reading the clock isn't part of rendering). */
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600 * 1000);

export default async function DashboardPage() {
  const { supabase } = await requireAdmin();
  const head = { count: 'exact' as const, head: true };
  const since = daysAgo(30).toISOString();

  const [total, cats, active, newOrders, recent, ordersRes] = await Promise.all([
    supabase.from('products').select('id', head),
    supabase.from('categories').select('id', head),
    supabase.from('products').select('id', head).eq('is_active', true),
    supabase.from('orders').select('id', head).eq('status', 'new'),
    supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(6),
    supabase
      .from('orders')
      .select('created_at, total, status, order_items(product_name, qty)')
      .gte('created_at', since)
      .neq('status', 'cancelled'),
  ]);
  if (recent.error) fail('products', recent.error);
  const orders = (ordersRes.data ?? []) as OrderLite[];

  // ---- orders per day (last 7 days) ----
  const today = dayKey(daysAgo(0));
  const days: { key: string; orders: number; sales: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    days.push({ key: dayKey(daysAgo(i)), orders: 0, sales: 0 });
  }
  for (const o of orders) {
    const d = days.find((x) => x.key === dayKey(new Date(o.created_at)));
    if (d) {
      d.orders++;
      d.sales += Number(o.total);
    }
  }
  const todayRow = days.find((d) => d.key === today)!;
  const week = days.reduce((a, d) => ({ orders: a.orders + d.orders, sales: a.sales + d.sales }), { orders: 0, sales: 0 });

  // ---- best sellers (last 30 days, by quantity) ----
  const qty = new Map<string, number>();
  for (const o of orders) for (const it of o.order_items) qty.set(it.product_name, (qty.get(it.product_name) ?? 0) + it.qty);
  const top = [...qty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const stats: [string, number, string, string?][] = [
    ['New Orders', newOrders.count ?? 0, '🧾', '/admin/orders?status=new'],
    ['Orders Today', todayRow.orders, '📅', '/admin/orders'],
    ['Active Products', active.count ?? 0, '✅', '/admin/products'],
    ['Total Products', total.count ?? 0, '🍰', '/admin/products'],
    ['Categories', cats.count ?? 0, '🗂️', '/admin/categories'],
  ];
  const products = (recent.data ?? []).map(mapProduct);

  return (
    <>
      <div className="stats">
        {stats.map(([label, n, icon, href]) => (
          <Link className="stat-card" key={label} href={href ?? '#'}>
            <span className="stat-icon">{icon}</span>
            <div><div className="stat-num">{n}</div><div className="stat-label">{label}</div></div>
          </Link>
        ))}
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-head">
            <h2>Orders – Last 7 Days</h2>
            <Link className="btn btn-outline btn-sm" href="/admin/orders">View orders</Link>
          </div>
          <div className="table-wrap">
            <table className="responsive">
              <thead><tr><th>Day</th><th>Orders</th><th>Sales</th></tr></thead>
              <tbody>
                {[...days].reverse().map((d) => (
                  <tr key={d.key}>
                    <td data-label="Day">{d.key === today ? <strong>Today</strong> : dayLabel(d.key)}</td>
                    <td data-label="Orders">{d.orders}</td>
                    <td data-label="Sales">{money(d.sales)}</td>
                  </tr>
                ))}
                <tr className="row-total">
                  <td data-label="Day"><strong>7 days</strong></td>
                  <td data-label="Orders"><strong>{week.orders}</strong></td>
                  <td data-label="Sales"><strong>{money(week.sales)}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="hint">Sales = order totals from the website (cancelled orders excluded; delivery fees and price-on-request items not included).</p>
        </div>

        <div className="card">
          <div className="card-head"><h2>Best Sellers – 30 Days</h2></div>
          {top.length ? (
            <ol className="top-list">
              {top.map(([name, n], i) => (
                <li key={name}>
                  <span className="fl-pos">{i + 1}</span>
                  <span className="fl-name">{name}</span>
                  <strong>{n} sold</strong>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">No orders in the last 30 days yet.</p>
          )}
        </div>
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
                  <td data-label="Status"><span className={`badge ${p.is_active ? 'on' : 'off'}`}>{p.is_active ? 'Active' : 'Sold out'}</span></td>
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
