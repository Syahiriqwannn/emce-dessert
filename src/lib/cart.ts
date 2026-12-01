'use client';
/**
 * Cart stored in the browser (localStorage) - same format/key as the PHP site's script.js,
 * so a customer's existing cart keeps working after the migration.
 * Only ids + quantities are stored; prices always come fresh from the database.
 */
export interface CartLine {
  pid: number;
  vid: number; // 0 = no variation
  qty: number;
  addons?: number[]; // selected add-on ids (sorted)
}

const sameAddons = (a: number[] = [], b: number[] = []) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

const KEY = 'emce_cart';
const EVENT = 'emce-cart-change';

export function loadCart(): CartLine[] {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
}

export function saveCart(c: CartLine[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* storage full / disabled */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function addToCart(pid: number, vid: number, qty: number, addons: number[] = []): void {
  const cart = loadCart();
  const sorted = [...addons].sort((a, b) => a - b);
  const hit = cart.find((i) => i.pid === pid && (i.vid || 0) === (vid || 0) && sameAddons(i.addons, sorted));
  if (hit) hit.qty = Math.min(99, hit.qty + qty);
  else cart.push(sorted.length ? { pid, vid: vid || 0, qty, addons: sorted } : { pid, vid: vid || 0, qty });
  saveCart(cart);
}

export function cartCount(): number {
  return loadCart().reduce((a, i) => a + (i.qty || 0), 0);
}

/** Subscribe to cart changes (this tab + other tabs). Returns an unsubscribe function. */
export function onCartChange(fn: () => void): () => void {
  const storage = (e: StorageEvent) => {
    if (e.key === KEY) fn();
  };
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener('storage', storage);
  };
}

const esc = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** Small bottom toast (same look as the PHP site). `cartLinkText` adds a "View cart" link. */
export function toast(message: string, cartLinkText?: string): void {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.innerHTML = esc(message) + (cartLinkText ? ` · <a href="/cart">${esc(cartLinkText)}</a>` : '');
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t!.classList.remove('show'), 2600);
}
