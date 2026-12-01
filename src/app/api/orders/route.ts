import { NextResponse, type NextRequest } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';
import { validId } from '@/lib/format';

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

  const { data, error } = await createPublicClient().rpc('create_order', {
    p_customer: name,
    p_method: method,
    p_area: str(body.area, 100) || null,
    p_date: date,
    p_time: time,
    p_note: str(body.note, 300) || null,
    p_lang: body.lang === 'en' ? 'en' : 'ms',
    p_items: items,
  });
  if (error) return NextResponse.json({ error: 'Could not save order' }, { status: 422 });

  return NextResponse.json({ id: Number(data) });
}
