import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
import OrdersBoard, { type BoardOrder } from '@/components/admin/OrdersBoard';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail } from '@/lib/data';
import { productImage } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Orders' };

type SP = Promise<Record<string, string | string[] | undefined>>;

const STATUS_KEYS: OrderStatus[] = ['new', 'confirmed', 'completed', 'cancelled'];

interface OrderRow {
  id: number;
  created_at: string;
  customer_name: string;
  phone?: string | null;
  address?: string | null;
  method: 'pickup' | 'delivery';
  area: string | null;
  wanted_date: string | null;
  wanted_time: string | null;
  note: string | null;
  lang: string | null;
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
    products: { image: string | null } | null;
  }[];
}

/** Orders saved from the cart, newest first. Table + detail modal (OrdersBoard). */
export default async function AdminOrdersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const filter = STATUS_KEYS.find((s) => s === sp.status) ?? null;

  let query = supabase
    .from('orders')
    .select('*, order_items(id, product_name, variation_name, addons, unit_price, qty, products(image))')
    .order('created_at', { ascending: false })
    .limit(200);
  if (filter) query = query.eq('status', filter);

  const [ordersRes, countsRes] = await Promise.all([query, supabase.from('orders').select('status')]);
  if (ordersRes.error) fail('orders', ordersRes.error);
  const rows = (ordersRes.data ?? []) as unknown as OrderRow[];

  const counts: Record<string, number> = {};
  for (const r of countsRes.data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1;

  const orders: BoardOrder[] = rows.map((o) => ({
    id: o.id,
    createdAt: o.created_at,
    customer: o.customer_name,
    phone: o.phone ?? null,
    address: o.address ?? null,
    method: o.method,
    area: o.area,
    wantedDate: o.wanted_date,
    wantedTime: o.wanted_time,
    note: o.note,
    lang: o.lang,
    subtotal: Number(o.total),
    codFee: Number(o.cod_fee ?? 0),
    lat: o.lat != null ? Number(o.lat) : null,
    lng: o.lng != null ? Number(o.lng) : null,
    distanceKm: o.distance_km != null ? Number(o.distance_km) : null,
    onRequest: o.has_price_on_request,
    status: o.status,
    items: [...o.order_items]
      .sort((a, b) => a.id - b.id)
      .map((it) => ({
        id: it.id,
        name: it.product_name,
        variation: it.variation_name,
        addons: it.addons,
        unitPrice: it.unit_price === null ? null : Number(it.unit_price),
        qty: it.qty,
        image: productImage(it.products?.image),
      })),
  }));

  return (
    <>
      <Flash flash={flashFrom(sp)} />
      <OrdersBoard orders={orders} counts={counts} filter={filter} />
    </>
  );
}
