import { NextResponse, type NextRequest } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';
import { mapProduct, PRODUCT_SELECT } from '@/lib/data';
import { productImage, validId } from '@/lib/format';
import type { CartProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Returns CURRENT product info (price, availability, variations) for the cart page,
 * so prices always come from the database, never from the browser.
 * Usage: /api/cart-data?ids=1,2,3
 */
export async function GET(request: NextRequest) {
  const ids = [
    ...new Set(
      (request.nextUrl.searchParams.get('ids') ?? '')
        .split(',')
        .map((raw) => validId(raw))
        .filter((i): i is number => i !== null),
    ),
  ].slice(0, 100);

  if (!ids.length) return NextResponse.json({ products: [] });

  const { data, error } = await createPublicClient().from('products').select(PRODUCT_SELECT).in('id', ids);
  if (error) return NextResponse.json({ error: 'Could not load products.' }, { status: 500 });

  const products: CartProduct[] = (data ?? []).map(mapProduct).map((p) => ({
    id: p.id,
    name: p.product_name,
    image: productImage(p.image),
    active: p.is_active,
    price: p.price,
    url: `/products/${p.id}`,
    variations: p.variations.map((v) => ({ id: v.id, name: v.variation_name, price: v.variation_price })),
    addons: p.addons.map((a) => ({ id: a.id, name: a.addon_name, price: a.addon_price })),
  }));

  return NextResponse.json({ products }, { headers: { 'Cache-Control': 'no-store' } });
}
