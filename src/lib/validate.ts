/**
 * Form validation helpers (ported from admin-product-save.php / admin-settings.php).
 */

/** Tidy a typed price: "55", "55.50", "55,50", "RM 55", "1,250.00" -> "55" / "55.50" / "1250.00". */
export function cleanPrice(v: string): string {
  let s = v.trim().replace(/^rm\s*/i, '');
  s = s.replace(/ /g, '');
  return /^\d+,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
}

/** True when the cleaned price is a plain non-negative number. */
export function priceOk(v: string): boolean {
  return /^\d{1,8}(\.\d{1,4})?$/.test(v);
}

/** Round to 2 decimals (DECIMAL(10,2)). */
export function toPrice(v: string): number {
  return Math.round(parseFloat(v) * 100) / 100;
}

/** WhatsApp number: digits only, country code included (0123456789 -> 60123456789). */
export function normaliseWhatsApp(v: string): string | null {
  let wa = v.replace(/\D/g, '');
  if (wa !== '' && wa[0] === '0') wa = '6' + wa;
  return /^\d{9,15}$/.test(wa) ? wa : null;
}

export const strLen = (s: string) => Array.from(s).length;
