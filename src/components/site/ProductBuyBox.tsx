'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { addToCart, loadCart, onCartChange, saveCart, toast, type CartLine } from '@/lib/cart';
import { money } from '@/lib/format';
import type { Addon, Variation } from '@/lib/types';
import { useT } from '@/components/LangProvider';

interface Props {
  id: number;
  name: string;
  isActive: boolean;
  price: number | null;
  priceLabel: string;
  variations: Variation[];
  addons: Addon[];
  askWaHref: string;
  children: React.ReactNode; // the description
}

/**
 * Price + multi-variation picker (each with its own quantity) + add-ons + Add to Cart,
 * with a live "In your cart" panel beside the variations (product details page).
 */
export default function ProductBuyBox({
  id, name, isActive, price, priceLabel, variations, addons, askWaHref, children,
}: Props) {
  const { t } = useT();
  // variation id -> quantity (several variations can be picked at once)
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [extras, setExtras] = useState<number[]>([]);
  const [qty, setQty] = useState('1');
  const [cart, setCart] = useState<CartLine[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  // Keep the "In your cart" panel in sync (this tab + other tabs)
  useEffect(() => {
    const sync = () => setCart(loadCart());
    sync();
    // Lines shown by default on wide screens; on phones the bar stays compact until tapped
    setPanelOpen(window.matchMedia('(min-width: 901px)').matches);
    return onCartChange(sync);
  }, []);

  const clamp = (v: string | number) => {
    let q = parseInt(String(v), 10);
    if (!q || q < 1) q = 1;
    if (q > 99) q = 99;
    return q;
  };

  const chosenAddons = addons.filter((a) => extras.includes(a.id));
  const addonsTotal = chosenAddons.reduce((sum, a) => sum + a.addon_price, 0);
  const picked = variations.filter((v) => picks[v.id]);
  const pickedQty = picked.reduce((n, v) => n + picks[v.id], 0);
  const base = variations.length ? null : price;
  const display = picked.length
    ? money(picked.reduce((sum, v) => sum + (v.variation_price + addonsTotal) * picks[v.id], 0))
    : base !== null
      ? money(base + addonsTotal)
      : priceLabel;

  const toggleAddon = (aid: number) =>
    setExtras((cur) => (cur.includes(aid) ? cur.filter((x) => x !== aid) : [...cur, aid]));

  const togglePick = (vid: number) =>
    setPicks((cur) => {
      const next = { ...cur };
      if (next[vid]) delete next[vid];
      else next[vid] = 1;
      return next;
    });
  const setPickQty = (vid: number, q: number) => setPicks((cur) => ({ ...cur, [vid]: clamp(q) }));

  const add = () => {
    const extra = chosenAddons.length ? ' + ' + chosenAddons.map((a) => a.addon_name).join(', ') : '';
    if (variations.length) {
      if (!picked.length) {
        toast(t.detail.selectFirst);
        listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      picked.forEach((v) => addToCart(id, v.id, picks[v.id], extras));
      const msg =
        picked.length === 1
          ? t.detail.added(`${name} (${picked[0].variation_name})${extra}`)
          : t.detail.multiAdded(name, pickedQty);
      setPicks({});
      toast(msg, t.detail.viewCartLink);
      return;
    }
    const q = clamp(qty);
    setQty(String(q));
    addToCart(id, 0, q, extras);
    toast(t.detail.added(name + extra), t.detail.viewCartLink);
  };

  // ---- live "In your cart" panel (this product's lines) ----
  const mine = cart.map((it, idx) => ({ it, idx })).filter((x) => x.it.pid === id);
  const cartTotal = cart.reduce((n, i) => n + (i.qty || 0), 0);
  const changeLine = (idx: number, d: number) => {
    const next = loadCart();
    if (!next[idx]) return;
    next[idx] = { ...next[idx], qty: Math.min(99, Math.max(1, next[idx].qty + d)) };
    saveCart(next);
  };
  const removeLine = (idx: number) => saveCart(loadCart().filter((_, k) => k !== idx));
  const lineInfo = (it: CartLine) => {
    const v = it.vid ? variations.find((x) => x.id === it.vid) : null;
    const ex = (it.addons ?? []).map((aid) => addons.find((a) => a.id === aid)).filter((a): a is Addon => !!a);
    const b = v ? v.variation_price : it.vid ? null : price;
    return {
      label: [v?.variation_name, ...ex.map((a) => `+ ${a.addon_name}`)].filter(Boolean).join(' · ') || name,
      unit: b === null ? null : b + ex.reduce((sum, a) => sum + a.addon_price, 0),
    };
  };

  const mineQty = mine.reduce((n, x) => n + x.it.qty, 0);
  const mineTotal = mine.reduce((sum, x) => {
    const u = lineInfo(x.it).unit;
    return u === null ? sum : sum + u * x.it.qty;
  }, 0);

  // Live cart preview: a compact bar that sticks under the navbar; tap to show / hide the lines.
  const cartPanel = (
    <aside className={`incart${panelOpen ? ' is-open' : ''}`} aria-live="polite">
      <div className="incart-bar">
        <button
          type="button"
          className="incart-toggle"
          aria-expanded={panelOpen}
          aria-controls="incart-lines"
          onClick={() => setPanelOpen((o) => !o)}
        >
          <span className="incart-head">
            <strong>🛒 {t.detail.inCart}</strong>
            <span key={cartTotal} className="incart-count">{t.detail.cartAll(cartTotal)}</span>
          </span>
          {mineQty > 0 && (
            <span key={`${mineQty}-${mineTotal}`} className="incart-sum">
              ×{mineQty}{mineTotal > 0 ? ` · ${money(mineTotal)}` : ''}
            </span>
          )}
          <span className="incart-chev" aria-hidden>▾</span>
        </button>
        {cartTotal > 0 && <Link className="incart-link" href="/cart">{t.detail.viewCart}</Link>}
      </div>
      {panelOpen && (
        <div id="incart-lines" className="incart-body">
          {mine.length === 0 ? (
            <p className="incart-empty">{t.detail.inCartEmpty}</p>
          ) : (
            <ul className="incart-list">
              {mine.map(({ it, idx }) => {
                const l = lineInfo(it);
                return (
                  <li key={idx}>
                    <div className="incart-info">
                      <span>{l.label}</span>
                      {l.unit !== null && <small>{money(l.unit * it.qty)}</small>}
                    </div>
                    <div className="qty-box sm">
                      <button type="button" aria-label={t.detail.decrease} onClick={() => changeLine(idx, -1)}>−</button>
                      <span>{it.qty}</span>
                      <button type="button" aria-label={t.detail.increase} onClick={() => changeLine(idx, 1)}>+</button>
                    </div>
                    <button type="button" className="incart-rm" aria-label={t.cart.remove} onClick={() => removeLine(idx)}>✕</button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </aside>
  );

  return (
    <>
      <div className="detail-price" id="priceDisplay">{display}</div>

      <p className="detail-desc">{children}</p>

      {!isActive ? (
        <>
          <div className="na-note">{t.detail.soldOutNote}</div>
          <a className="btn btn-wa btn-lg" href={askWaHref} target="_blank" rel="noopener">{t.detail.askWa}</a>
        </>
      ) : (
        <>
          {cartPanel}

          {variations.length > 0 && (
            <>
              <h3 className="var-title">{t.detail.variations}</h3>
              <div>
                <div>
                  <div className="var-list" ref={listRef}>
                    {variations.map((v) => {
                      const on = !!picks[v.id];
                      return (
                        <div key={v.id} className={`var-option var-multi${on ? ' active' : ''}`}>
                          <label className="var-main">
                            <input type="checkbox" name="variation" value={v.id} checked={on} onChange={() => togglePick(v.id)} />
                            <span className="var-name">{v.variation_name}</span>
                            <span className="var-price">{money(v.variation_price)}</span>
                          </label>
                          {on && (
                            <div className="qty-box sm" aria-label={t.detail.quantity}>
                              <button type="button" aria-label={t.detail.decrease} onClick={() => setPickQty(v.id, picks[v.id] - 1)}>−</button>
                              <span>{picks[v.id]}</span>
                              <button type="button" aria-label={t.detail.increase} onClick={() => setPickQty(v.id, picks[v.id] + 1)}>+</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <p className="hint">{t.detail.variationsHint}</p>
                </div>
              </div>
            </>
          )}

          {addons.length > 0 && (
            <>
              <h3 className="var-title">{t.detail.addons}</h3>
              <div className="var-list addon-list">
                {addons.map((a) => (
                  <label key={a.id} className={`var-option${extras.includes(a.id) ? ' active' : ''}`}>
                    <input type="checkbox" checked={extras.includes(a.id)} onChange={() => toggleAddon(a.id)} />
                    <span className="var-name">{a.addon_name}</span>
                    <span className="var-price">+{money(a.addon_price)}</span>
                  </label>
                ))}
              </div>
            </>
          )}

          <div className="add-row">
            {variations.length > 0 ? (
              picked.length > 0 && (
                <span className="pick-sum">{t.detail.selectedTotal}: <b>{pickedQty}</b></span>
              )
            ) : (
              <div className="qty-box" aria-label={t.detail.quantity}>
                <button type="button" id="qtyMinus" aria-label={t.detail.decrease} onClick={() => setQty(String(clamp(clamp(qty) - 1)))}>−</button>
                <input
                  type="number"
                  id="qtyInput"
                  value={qty}
                  min={1}
                  max={99}
                  inputMode="numeric"
                  onChange={(e) => setQty(e.target.value)}
                  onBlur={() => setQty(String(clamp(qty)))}
                />
                <button type="button" id="qtyPlus" aria-label={t.detail.increase} onClick={() => setQty(String(clamp(clamp(qty) + 1)))}>+</button>
              </div>
            )}
            <button id="addBtn" className="btn btn-primary btn-lg" type="button" onClick={add}>
              {variations.length ? t.detail.addSelected(pickedQty) : t.detail.addToCart}
            </button>
          </div>
        </>
      )}
    </>
  );
}
