import { NextResponse, type NextRequest } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';
import { validId } from '@/lib/format';
import { normaliseWhatsApp } from '@/lib/validate';

export const dynamic = 'force-dynamic';

/**
 * "Track my order": returns one order only when BOTH the order number and the
 * phone used for it match (checked inside the database by order_status()).
 * POST, so the phone number never ends up in URLs or server logs.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  const id = validId(typeof body.order === 'string' ? body.order.replace(/^#/, '') : (body.order as number));
  const phone = normaliseWhatsApp(typeof body.phone === 'string' ? body.phone.slice(0, 30) : '');
  if (!id || !phone) return NextResponse.json({ error: 'invalid' }, { status: 400 });

  const { data, error } = await createPublicClient().rpc('order_status', { p_id: id, p_phone: phone });
  if (error) return NextResponse.json({ error: 'unavailable' }, { status: 503 }); // e.g. migration 006 not run
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ order: data }, { headers: { 'Cache-Control': 'no-store' } });
}
