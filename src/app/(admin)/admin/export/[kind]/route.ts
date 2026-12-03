import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * Backup downloads for Admin > Settings > Data backup:
 *   /admin/export/orders  /admin/export/order-items  /admin/export/products  /admin/export/settings
 * CSV with a UTF-8 BOM so Excel shows Malay text / symbols correctly. Admins only (RLS checks again).
 */

type Row = Record<string, unknown>;

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (head: string[], rows: unknown[][]) =>
  '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

/** Supabase returns at most 1000 rows per request, so page through everything. */
async function all(db: SupabaseClient, table: string, select: string, order: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(select).order(order).range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) return out;
  }
}

const EXPORTS: Record<string, (db: SupabaseClient) => Promise<string>> = {
  async orders(db) {
    const rows = await all(
      db,
      'orders',
      'id, created_at, customer_name, phone, method, address, area, lat, lng, distance_km, wanted_date, wanted_time, note, lang, total, cod_fee, has_price_on_request, status, order_items(product_name, variation_name, addons, qty)',
      'id',
    );
    return toCsv(
      ['Order ID', 'Created at', 'Customer', 'Phone', 'Method', 'Address', 'Area', 'Latitude', 'Longitude', 'Distance (km)',
        'Wanted date', 'Wanted time', 'Note', 'Language', 'Items total (RM)', 'COD fee (RM)', 'Grand total (RM)',
        'Has price-on-request items', 'Status', 'Items'],
      rows.map((o) => {
        const items = (o.order_items as Row[] | null) ?? [];
        return [
          o.id, o.created_at, o.customer_name, o.phone, o.method, o.address, o.area, o.lat, o.lng, o.distance_km,
          o.wanted_date, o.wanted_time, o.note, o.lang, o.total, o.cod_fee ?? 0,
          (Number(o.total) + Number(o.cod_fee ?? 0)).toFixed(2), o.has_price_on_request ? 'Yes' : 'No', o.status,
          items.map((i) => `${i.qty}x ${i.product_name}${i.variation_name ? ` (${i.variation_name})` : ''}${i.addons ? ` + ${i.addons}` : ''}`).join('; '),
        ];
      }),
    );
  },

  async 'order-items'(db) {
    const rows = await all(db, 'order_items', 'id, order_id, product_id, product_name, variation_name, addons, unit_price, qty', 'id');
    return toCsv(
      ['Item ID', 'Order ID', 'Product ID', 'Product', 'Variation', 'Add-ons', 'Unit price (RM)', 'Qty', 'Line total (RM)'],
      rows.map((i) => [
        i.id, i.order_id, i.product_id, i.product_name, i.variation_name, i.addons, i.unit_price, i.qty,
        i.unit_price === null ? '' : (Number(i.unit_price) * Number(i.qty)).toFixed(2),
      ]),
    );
  },

  async products(db) {
    const rows = await all(
      db,
      'products',
      'id, product_name, description, image, price, price_type, is_active, is_featured, sort_order, created_at, categories(category_name), product_variations(variation_name, variation_price), product_addons(addon_name, addon_price)',
      'id',
    );
    return toCsv(
      ['Product ID', 'Name', 'Category', 'Description', 'Price (RM)', 'Price type', 'Available', 'Featured', 'Featured order',
        'Variations', 'Add-ons', 'Image', 'Created at'],
      rows.map((p) => [
        p.id, p.product_name, (p.categories as Row | null)?.category_name, p.description, p.price, p.price_type,
        p.is_active ? 'Yes' : 'No', p.is_featured ? 'Yes' : 'No', p.sort_order,
        ((p.product_variations as Row[] | null) ?? []).map((v) => `${v.variation_name} = RM${v.variation_price}`).join('; '),
        ((p.product_addons as Row[] | null) ?? []).map((a) => `${a.addon_name} = +RM${a.addon_price}`).join('; '),
        p.image, p.created_at,
      ]),
    );
  },

  async settings(db) {
    const rows = await all(db, 'settings', 'setting_key, setting_value', 'setting_key');
    return toCsv(['Setting', 'Value'], rows.map((s) => [s.setting_key, s.setting_value]));
  },
};

export async function GET(_req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const run = EXPORTS[kind];
  if (!run) return NextResponse.json({ error: 'Unknown export' }, { status: 404 });

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  const { data: isAdmin } = user ? await db.rpc('is_admin') : { data: false };
  if (!user || isAdmin !== true) return NextResponse.json({ error: 'Admins only' }, { status: 403 });

  try {
    const csv = await run(db);
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="emce-${kind}-${day}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Could not export. Please try again.' }, { status: 500 });
  }
}
