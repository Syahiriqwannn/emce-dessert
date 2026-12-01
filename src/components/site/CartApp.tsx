'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { loadCart, saveCart, type CartLine } from '@/lib/cart';
import { money } from '@/lib/format';
import type { CartProduct } from '@/lib/types';

interface Line {
  idx: number;
  it: CartLine;
  p?: CartProduct;
  v?: CartProduct['variations'][number] | null;
  unit?: number | null;
  bad?: string;
}

/** Cart page: review items, then send the order through WhatsApp. */
export default function CartApp({ wa }: { wa: string }) {
  const [cart, setCart] = useState<CartLine[] | null>(null);
  const [info, setInfo] = useState<Record<number, CartProduct>>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [note, setNote] = useState('');

  useEffect(() => {
    const c = loadCart();
    setCart(c);
    if (!c.length) {
      setStatus('ready');
      return;
    }
    const ids = [...new Set(c.map((i) => i.pid))].join(',');
    fetch(`/api/cart-data?ids=${ids}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d: { products?: CartProduct[] }) => {
        const map: Record<number, CartProduct> = {};
        (d.products ?? []).forEach((p) => (map[p.id] = p));
        setInfo(map);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  const update = (next: CartLine[]) => {
    saveCart(next);
    setCart([...next]);
  };

  const { lines, total, hasOnRequest, orderable } = useMemo(() => {
    let total = 0;
    let hasOnRequest = false;
    let orderable = 0;
    const lines: Line[] = (cart ?? []).map((it, idx) => {
      const p = info[it.pid];
      if (!p) return { idx, it, bad: 'This product is no longer available.' };
      const v = it.vid ? p.variations.find((x) => x.id === it.vid) : null;
      if (it.vid && !v) return { idx, it, p, bad: 'This option is no longer available.' };
      if (!it.vid && p.variations.length) return { idx, it, p, bad: 'Please choose a size / option again.' };
      if (!p.active) return { idx, it, p, v, bad: 'Not Available' };
      const unit = v ? v.price : p.price;
      if (unit === null) hasOnRequest = true;
      else total += unit * it.qty;
      orderable++;
      return { idx, it, p, v, unit };
    });
    return { lines, total, hasOnRequest, orderable };
  }, [cart, info]);

  if (status === 'loading' || cart === null) {
    return <p className="muted center">Loading your cart…</p>;
  }
  if (status === 'error') {
    return (
      <div className="empty">
        <h3>Could not load your cart</h3>
        <p>Please refresh the page and try again.</p>
      </div>
    );
  }
  if (!cart.length) {
    return (
      <div className="empty">
        <div className="empty-icon">🛒</div>
        <h3>Your cart is empty</h3>
        <p>Browse our desserts and add your favourites.</p>
        <Link className="btn btn-primary" href="/products">Browse products</Link>
      </div>
    );
  }

  const buildLink = () => {
    const ok = lines.filter((l) => !l.bad);
    let msg = 'Hello EMCE DESSERT, I would like to order:\n\n';
    ok.forEach((l, i) => {
      const price = l.unit === null || l.unit === undefined ? 'price on request' : money(l.unit * l.it.qty);
      msg += `${i + 1}. ${l.p!.name}${l.v ? ' (' + l.v.name + ')' : ''} x${l.it.qty} - ${price}\n`;
    });
    msg += `\nTotal: ${money(total)}${hasOnRequest ? ' (excluding price-on-request items)' : ''}`;
    const n = note.trim();
    if (n) msg += `\n\nNote: ${n}`;
    msg += '\n\nThank you!';
    return `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
  };

  const inc = (i: number) => update(cart.map((c, k) => (k === i ? { ...c, qty: Math.min(99, c.qty + 1) } : c)));
  const dec = (i: number) => update(cart.map((c, k) => (k === i ? { ...c, qty: Math.max(1, c.qty - 1) } : c)));
  const rm = (i: number) => update(cart.filter((_, k) => k !== i));
  const clear = () => {
    if (confirm('Remove all items from your cart?')) update([]);
  };

  return (
    <div className="cart-layout">
      <div className="cart-list">
        {lines.map((l) => {
          const name = l.p ? l.p.name : 'Unknown product';
          const opt = l.v ? <span className="ci-opt">{l.v.name}</span> : null;
          // eslint-disable-next-line @next/next/no-img-element
          const img = l.p ? <img src={l.p.image} alt="" /> : null;
          if (l.bad) {
            return (
              <div key={l.idx} className="cart-item is-unavailable">
                <div className="ci-img">{img}</div>
                <div className="ci-info"><strong>{name}</strong>{opt}<span className="ci-bad">{l.bad}</span></div>
                <button className="ci-remove" aria-label="Remove" onClick={() => rm(l.idx)}>✕</button>
              </div>
            );
          }
          const onRequest = l.unit === null || l.unit === undefined;
          return (
            <div key={l.idx} className="cart-item">
              <Link className="ci-img" href={l.p!.url}>{img}</Link>
              <div className="ci-info">
                <Link href={l.p!.url}><strong>{name}</strong></Link>{opt}
                <span className="ci-unit">{onRequest ? 'Price on request' : money(l.unit!) + ' each'}</span>
              </div>
              <div className="qty-box sm">
                <button type="button" aria-label="Decrease" onClick={() => dec(l.idx)}>−</button>
                <span>{l.it.qty}</span>
                <button type="button" aria-label="Increase" onClick={() => inc(l.idx)}>+</button>
              </div>
              <div className="ci-sub">{onRequest ? 'Price on request' : money(l.unit! * l.it.qty)}</div>
              <button className="ci-remove" aria-label="Remove" onClick={() => rm(l.idx)}>✕</button>
            </div>
          );
        })}
        <button className="btn btn-outline btn-sm" id="clearCart" type="button" onClick={clear}>Clear cart</button>
      </div>

      <aside className="cart-summary">
        <h3>Order Summary</h3>
        <div className="sum-row">
          <span>Items</span>
          <span>{lines.filter((l) => !l.bad).reduce((a, l) => a + l.it.qty, 0)}</span>
        </div>
        <div className="sum-row total"><span>Total</span><span>{money(total)}</span></div>
        {hasOnRequest && (
          <p className="hint">Some items are “price on request” and are not included in the total. We will confirm on WhatsApp.</p>
        )}
        {lines.some((l) => l.bad) && (
          <p className="hint warn">Unavailable items are left out of your order. Remove them to tidy up your cart.</p>
        )}
        <label className="notes">
          Note for the seller (optional)
          <textarea
            id="orderNote"
            rows={3}
            maxLength={300}
            placeholder="e.g. pickup time, delivery area, cake message"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <a
          id="waOrder"
          className={`btn btn-wa btn-lg ${orderable ? '' : 'disabled'}`}
          target="_blank"
          rel="noopener"
          href={orderable ? buildLink() : '#'}
          onClick={(e) => {
            if (!orderable) e.preventDefault();
          }}
        >
          Order via WhatsApp
        </a>
        <p className="hint">You will be taken to WhatsApp with your order already written.</p>
      </aside>
    </div>
  );
}
