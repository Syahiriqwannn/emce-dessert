import { NextResponse, type NextRequest } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';
import { validId } from '@/lib/format';
import { validLat, validLng } from '@/lib/delivery';
import { normaliseWhatsApp } from '@/lib/validate';
import { bookingRules, dateProblem, todayMY } from '@/lib/booking';
import { getSettings } from '@/lib/data';

export const dynamic = 'force-dynamic';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * Saves an order before the customer is sent to WhatsApp.
 * Prices/availability are recalculated inside the database (create_order),
 * so nothing sent from the browser can change the total.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const name = str(body.name, 60);
  const method = body.method === 'delivery' ? 'delivery' : 'pickup';
  const date = typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
  const time = typeof body.time === 'string' && /^\d{2}:\d{2}$/.test(body.time) ? body.time : null;
  const items = Array.isArray(body.items)
    ? body.items.slice(0, 50).flatMap((raw) => {
        const it = raw as Record<string, unknown>;
        const pid = validId(it.pid as string);
        if (!pid) return [];
        const qty = Math.min(99, Math.max(1, Number(it.qty) || 1));
        const vid = validId(it.vid as string) ?? 0;
        const addons = Array.isArray(it.addons) ? it.addons.map((a) => validId(a as string)).filter((a): a is number => !!a) : [];
        return [{ pid, vid, qty, addons }];
      })
    : [];

  if (!name || !items.length) return NextResponse.json({ error: 'Missing details' }, { status: 400 });

  // Map pin (delivery only). The database re-checks the distance and sets the COD fee.
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const km = Number(body.distance_km);
  const hasPin = method === 'delivery' && body.lat != null && body.lng != null && validLat(lat) && validLng(lng);

  // Contact details: phone for every order, full address for delivery only
  const phone = normaliseWhatsApp(str(body.phone, 30));
  const address = method === 'delivery' ? str(body.address, 300) : '';
  if (!phone || (method === 'delivery' && !address)) {
    return NextResponse.json({ error: 'Missing details' }, { status: 400 });
  }

  // Order date rules (Admin > Settings). The database checks them again, including the daily limit.
  const rules = bookingRules(await getSettings());
  const problem = dateProblem(date ?? '', rules, todayMY());
  if (problem === 'missing') return NextResponse.json({ error: 'Missing details' }, { status: 400 });
  if (problem) return NextResponse.json({ error: problem }, { status: 409 });

  const db = createPublicClient();
  const base = {
    p_customer: name,
    p_method: method,
    p_area: str(body.area, 100) || null,
    p_date: date,
    p_time: time,
    p_note: str(body.note, 300) || null,
    p_lang: body.lang === 'en' ? 'en' : 'ms',
    p_items: items,
  };
  const withPin = {
    ...base,
    p_lat: hasPin ? lat : null,
    p_lng: hasPin ? lng : null,
    p_distance_km: hasPin && Number.isFinite(km) && km >= 0 ? Math.min(km, 1000) : null,
  };
  let { data, error } = await db.rpc('create_order', { ...withPin, p_phone: phone, p_address: address || null });
  // Migration 005 not run yet: still save the order (without phone/address)
  if (error?.code === 'PGRST202') ({ data, error } = await db.rpc('create_order', withPin));
  // Migration 004 not run yet: still save the order (without the pin)
  if (error?.code === 'PGRST202') ({ data, error } = await db.rpc('create_order', base));
  if (error) {
    const booking = /BOOKING_(TOO_EARLY|CLOSED|FULL|DATE_REQUIRED)/.exec(error.message ?? '')?.[1];
    if (booking === 'TOO_EARLY') return NextResponse.json({ error: 'early' }, { status: 409 });
    if (booking === 'CLOSED') return NextResponse.json({ error: 'closed' }, { status: 409 });
    if (booking === 'FULL') return NextResponse.json({ error: 'full' }, { status: 409 });
    return NextResponse.json({ error: 'Could not save order' }, { status: 422 });
  }

  return NextResponse.json({ id: Number(data) });
}
