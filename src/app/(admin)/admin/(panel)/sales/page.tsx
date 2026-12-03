import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { fail } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sales Report' };

type SP = Promise<Record<string, string | string[] | undefined>>;
type StatusFilter = 'all' | 'paid' | 'pending' | 'cancelled';
interface Item { product_name: string; qty: number; unit_price: number | null; products: { categories: { category_name: string } | null } | null }
interface Order { id: number; created_at: string; customer_name: string; total: number; status: string; order_items: Item[] }
const money = (n: number) => `RM ${n.toFixed(2)}`;
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(d);
const dateLabel = (key: string, month = false) => new Intl.DateTimeFormat('en-GB', { day: month ? undefined : '2-digit', month: month ? 'short' : 'short', year: month ? undefined : undefined, timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`));
const statusNames: Record<string, string> = { new: 'New', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
const badge: Record<string, string> = { new: 'star', confirmed: 'on', completed: 'done', cancelled: 'off' };

/** The date `n` days before now (kept outside the component: reading the clock isn't part of rendering). */
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);

export default async function SalesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const validDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  const preset = typeof sp.preset === 'string' ? sp.preset : '7days';
  const status = (['all', 'paid', 'pending', 'cancelled'].includes(String(sp.status)) ? sp.status : 'all') as StatusFilter;
  const today = dayKey(daysAgo(0));
  let start = validDate(sp.start), end = validDate(sp.end);
  if (!start && !end) {
    if (preset === 'today') start = end = today;
    else if (preset === '7days') [start, end] = [dayKey(daysAgo(6)), today];
    else if (preset === 'month') [start, end] = [`${today.slice(0, 7)}-01`, today];
  }
  let query = supabase.from('orders').select('id, created_at, customer_name, total, status, order_items(product_name, qty, unit_price, products(categories(category_name)))').order('created_at', { ascending: false });
  if (start) query = query.gte('created_at', `${start}T00:00:00+08:00`);
  if (end) query = query.lt('created_at', `${dayKey(new Date(new Date(`${end}T00:00:00+08:00`).getTime() + 86400000))}T00:00:00+08:00`);
  if (status === 'paid') query = query.eq('status', 'completed');
  if (status === 'pending') query = query.in('status', ['new', 'confirmed']);
  if (status === 'cancelled') query = query.eq('status', 'cancelled');
  const { data, error } = await query;
  if (error) fail('orders', error);
  const orders = (data ?? []) as unknown as Order[];
  const salesOrders = orders.filter((o) => o.status !== 'cancelled');
  const revenue = salesOrders.reduce((sum, o) => sum + Number(o.total), 0);
  const units = new Map<string, { category: string; qty: number; revenue: number }>();
  const categories = new Map<string, { revenue: number; units: number }>();
  for (const order of salesOrders) for (const item of order.order_items ?? []) {
    const category = item.products?.categories?.category_name ?? 'Uncategorized';
    const product = units.get(item.product_name) ?? { category, qty: 0, revenue: 0 };
    product.qty += Number(item.qty);
    product.revenue += Number(item.unit_price ?? 0) * Number(item.qty);
    units.set(item.product_name, product);
    const cat = categories.get(category) ?? { revenue: 0, units: 0 };
    cat.revenue += Number(item.unit_price ?? 0) * Number(item.qty);
    cat.units += Number(item.qty);
    categories.set(category, cat);
  }
  const topProducts = [...units.entries()].sort((a, b) => b[1].qty - a[1].qty);
  const top = topProducts[0];
  const period: { key: string; revenue: number }[] = [];
  if (preset === 'all' && !start && !end) {
    for (const o of salesOrders) { const key = `${dayKey(new Date(o.created_at)).slice(0, 7)}-01`; const row = period.find((x) => x.key === key); if (row) row.revenue += Number(o.total); else period.push({ key, revenue: Number(o.total) }); }
    period.sort((a, b) => a.key.localeCompare(b.key));
  } else if (start && end) {
    const from = new Date(`${start}T00:00:00Z`), to = new Date(`${end}T00:00:00Z`);
    for (const d = new Date(from); d <= to && period.length < 366; d.setUTCDate(d.getUTCDate() + 1)) period.push({ key: d.toISOString().slice(0, 10), revenue: 0 });
    for (const o of salesOrders) { const key = dayKey(new Date(o.created_at)); const row = period.find((x) => x.key === key); if (row) row.revenue += Number(o.total); }
  }
  const chart = period.slice(-31), maxRevenue = Math.max(...chart.map((d) => d.revenue), 1);
  const queryFor = (p: string) => `/admin/sales?preset=${p}&status=${status}`;
  const fmtDate = (v: string) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(v));
  const csvRows = [
    ['Order ID', 'Date', 'Customer', 'Items', 'Status', 'Total (RM)'],
    ...orders.map((o) => [String(o.id), o.created_at, o.customer_name, (o.order_items ?? []).map((i) => `${i.qty}x ${i.product_name}`).join('; '), statusNames[o.status] ?? o.status, Number(o.total).toFixed(2)]),
  ];
  const csv = csvRows.map((row) => row.map((v) => `"${v.replaceAll('"', '""')}"`).join(',')).join('\n');
  const csvHref = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;

  return <>
    <div className="card">
      <div className="card-head"><h2>Report Filters</h2><a className="btn btn-primary btn-sm" href={csvHref} download={`emce-dessert-sales-report-${today}.csv`}>Export CSV</a></div>
      <div className="tabs">
        {[['today', 'Today'], ['7days', 'Last 7 Days'], ['month', 'This Month'], ['all', 'All Time']].map(([key, label]) => <Link key={key} className={preset === key && !start && !end ? 'on' : ''} href={queryFor(key)}>{label}</Link>)}
      </div>
      <form method="get" className="admin-filters">
        <input type="date" name="start" aria-label="Start date" defaultValue={validDate(sp.start)} />
        <input type="date" name="end" aria-label="End date" defaultValue={validDate(sp.end)} />
        <select name="status" aria-label="Order status" defaultValue={status}><option value="all">All Orders</option><option value="paid">Completed / Paid</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option></select>
        <input type="hidden" name="preset" value="custom" />
        <button className="btn btn-outline btn-sm" type="submit">Apply Filters</button>
      </form>
    </div>

    <div className="stats">
      <div className="stat-card"><span className="stat-icon">💰</span><div><div className="stat-num">{money(revenue)}</div><div className="stat-label">Total Revenue (RM)</div></div></div>
      <div className="stat-card"><span className="stat-icon">🧾</span><div><div className="stat-num">{orders.length}</div><div className="stat-label">Total Orders</div></div></div>
      <div className="stat-card"><span className="stat-icon">📊</span><div><div className="stat-num">{money(salesOrders.length ? revenue / salesOrders.length : 0)}</div><div className="stat-label">Average Order Value (RM)</div></div></div>
      <div className="stat-card"><span className="stat-icon">🍰</span><div><div className="stat-num">{top ? `${top[1].qty} sold` : '—'}</div><div className="stat-label">{top?.[0] ?? 'Top-Selling Product'}</div></div></div>
    </div>

    <div className="card"><div className="card-head"><h2>Revenue Trend</h2><span className="muted">Sales by {preset === 'all' && !start && !end ? 'month' : 'day'} (RM)</span></div>
      {chart.length ? <div role="img" aria-label="Revenue chart" style={{ display: 'flex', alignItems: 'end', gap: 6, height: 190, overflowX: 'auto', padding: '12px 4px 0' }}>{chart.map((d) => <div key={d.key} title={`${d.key}: ${money(d.revenue)}`} style={{ minWidth: 24, flex: 1, display: 'flex', height: '100%', flexDirection: 'column', justifyContent: 'end', alignItems: 'center', gap: 5 }}><span style={{ fontSize: '.65rem', color: 'var(--muted)' }}>{d.revenue ? d.revenue.toFixed(0) : ''}</span><div style={{ background: 'var(--green-mid)', borderRadius: '5px 5px 0 0', height: `${Math.max(d.revenue / maxRevenue * 130, d.revenue ? 5 : 1)}px`, width: '70%' }} /><small className="muted">{dateLabel(d.key, preset === 'all')}</small></div>)}</div> : <p className="muted">No sales for this period.</p>}
    </div>

    <div className="two-col">
      <section className="card"><div className="card-head"><h2>Top-Selling Products</h2></div><div className="table-wrap"><table className="responsive"><thead><tr><th>Product Name</th><th>Category</th><th>Units Sold</th><th>Revenue (RM)</th><th>% Share</th></tr></thead><tbody>{topProducts.map(([name, p]) => <tr key={name}><td data-label="Product Name">{name}</td><td data-label="Category">{p.category}</td><td data-label="Units Sold">{p.qty}</td><td data-label="Revenue (RM)">{money(p.revenue)}</td><td data-label="% Share">{revenue ? `${(p.revenue / revenue * 100).toFixed(1)}%` : '0.0%'}</td></tr>)}{!topProducts.length && <tr><td colSpan={5} className="muted">No product sales in this period.</td></tr>}</tbody></table></div></section>
      <section className="card"><div className="card-head"><h2>Sales by Category</h2></div><div className="table-wrap"><table className="responsive"><thead><tr><th>Category</th><th>Units</th><th>Revenue (RM)</th></tr></thead><tbody>{[...categories.entries()].sort((a, b) => b[1].revenue - a[1].revenue).map(([name, c]) => <tr key={name}><td data-label="Category">{name}</td><td data-label="Units">{c.units}</td><td data-label="Revenue (RM)">{money(c.revenue)}</td></tr>)}{!categories.size && <tr><td colSpan={3} className="muted">No category sales in this period.</td></tr>}</tbody></table></div></section>
    </div>

    <section className="card"><div className="card-head"><h2>Filtered Orders Ledger</h2><span className="muted">{orders.length} orders</span></div><div className="table-wrap"><table className="responsive"><thead><tr><th>Order ID</th><th>Date</th><th>Customer</th><th>Items Summary</th><th>Status</th><th>Total (RM)</th></tr></thead><tbody>{orders.map((o) => <tr key={o.id}><td data-label="Order ID"><Link href={`/admin/orders`}>#{o.id}</Link></td><td data-label="Date">{fmtDate(o.created_at)}</td><td data-label="Customer">{o.customer_name}</td><td data-label="Items Summary">{(o.order_items ?? []).map((i) => `${i.qty}× ${i.product_name}`).join(', ') || '—'}</td><td data-label="Status"><span className={`badge ${badge[o.status] ?? ''}`}>{statusNames[o.status] ?? o.status}</span></td><td data-label="Total (RM)">{money(Number(o.total))}</td></tr>)}{!orders.length && <tr><td colSpan={6} className="muted">No orders match these filters.</td></tr>}</tbody></table></div></section>
  </>;
}
