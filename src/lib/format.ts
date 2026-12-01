/**
 * Pure helpers shared by server + client (ported from functions.php).
 */
import type { Product, Settings } from './types';
import { IMAGE_BUCKET } from './env';

/** 55 -> "RM55", 10.5 -> "RM10.5" */
export function money(n: number | string): string {
  const v = Math.round(Number(n) * 100) / 100;
  return 'RM' + v.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Human-friendly price text (variations must be attached).
 *  fixed          -> RM12
 *  range          -> RM10 - RM15   (from variations)
 *  starting_from  -> From RM50
 *  no price at all-> Price on request
 */
export function priceLabel(
  p: Pick<Product, 'price' | 'price_type' | 'variations'>,
  lang: 'en' | 'ms' = 'en',
): string {
  const prices = (p.variations ?? []).map((v) => Number(v.variation_price));
  const min = prices.length ? Math.min(...prices) : null;
  const max = prices.length ? Math.max(...prices) : null;
  const base = p.price !== null ? Number(p.price) : min;
  if (base === null) return lang === 'ms' ? 'Harga atas permintaan' : 'Price on request';

  switch (p.price_type) {
    case 'starting_from':
      return (lang === 'ms' ? 'Dari ' : 'From ') + money(base);
    case 'range':
      return min !== null && max !== null && max > min ? `${money(min)} - ${money(max)}` : money(base);
    default:
      return money(base);
  }
}

/** Sort value: fixed price, or the cheapest variation when no price is set. */
export function sortPrice(p: Product): number | null {
  if (p.price !== null) return Number(p.price);
  const prices = p.variations.map((v) => Number(v.variation_price));
  return prices.length ? Math.min(...prices) : null;
}

/** Same as PHP mb_strimwidth($s, 0, width, '…') */
export function strimwidth(s: string | null | undefined, width: number): string {
  const chars = Array.from(s ?? '');
  if (chars.length <= width) return chars.join('');
  return chars.slice(0, width - 1).join('') + '…';
}

export function setting(s: Settings, key: string, fallback = ''): string {
  const v = s[key];
  return v !== undefined && v !== null && v !== '' ? v : fallback;
}

/** Digits only (keeps X so the placeholder number still works while testing). */
export function waNumber(s: Settings): string {
  return setting(s, 'whatsapp_number', '601XXXXXXXXX').replace(/[^0-9X]/gi, '');
}

/** General enquiry link. */
export function waGeneral(s: Settings): string {
  return `https://wa.me/${waNumber(s)}?text=${encodeURIComponent('Hello EMCE DESSERT, I would like to make an enquiry.')}`;
}

/** Public URL for a product image (storage path or full URL), or the placeholder. */
export function productImage(img: string | null | undefined): string {
  if (!img) return '/placeholder.svg';
  if (/^https?:\/\//i.test(img)) return img;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return '/placeholder.svg';
  const path = img.split('/').map(encodeURIComponent).join('/');
  return `${base.replace(/\/$/, '')}/storage/v1/object/public/${IMAGE_BUCKET}/${path}`;
}

export function categoryIcon(name: string): string {
  const m: Record<string, string> = {
    Brownies: '🍫', 'Cakes in Box': '🍰', 'Burnt Cheesecake': '🧀',
    Cheesetart: '🥧', Cheesecuit: '🍮', 'Kek Tapak Kuda': '🎂',
    'Chocolate Desserts': '🍩', 'Decoration Cakes': '🎉', 'Other Desserts': '🍨',
  };
  return m[name] ?? '🍰';
}

/** Validate an id from the URL / a form. Returns a positive integer or null. */
export function validId(v: unknown): number | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const s = String(v).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

/** "25 Nov 2026" in Malaysian time. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur',
  }).format(new Date(iso));
}
