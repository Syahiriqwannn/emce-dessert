'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { addToCart, toast } from '@/lib/cart';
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

/** Price + variation picker + add-ons + quantity + Add to Cart (product details page). */
export default function ProductBuyBox({
  id, name, isActive, price, priceLabel, variations, addons, askWaHref, children,
}: Props) {
  const { t } = useT();
  const [selected, setSelected] = useState<Variation | null>(null);
  const [extras, setExtras] = useState<number[]>([]);
  const [qty, setQty] = useState('1');
  const listRef = useRef<HTMLDivElement>(null);

  const clamp = (v: string | number) => {
    let q = parseInt(String(v), 10);
    if (!q || q < 1) q = 1;
    if (q > 99) q = 99;
    return q;
  };

  const chosenAddons = addons.filter((a) => extras.includes(a.id));
  const addonsTotal = chosenAddons.reduce((sum, a) => sum + a.addon_price, 0);
  const base = selected ? selected.variation_price : variations.length ? null : price;
  const display = base !== null ? money(base + addonsTotal) : priceLabel;

  const toggleAddon = (aid: number) =>
    setExtras((cur) => (cur.includes(aid) ? cur.filter((x) => x !== aid) : [...cur, aid]));

  const add = () => {
    let vid = 0;
    let label = name;
    if (variations.length) {
      if (!selected) {
        toast(t.detail.selectFirst);
        listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      vid = selected.id;
      label += ` (${selected.variation_name})`;
    }
    if (chosenAddons.length) label += ' + ' + chosenAddons.map((a) => a.addon_name).join(', ');
    const q = clamp(qty);
    setQty(String(q));
    addToCart(id, vid, q, extras);
    toast(t.detail.added(label), t.detail.viewCartLink);
  };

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
          {variations.length > 0 && (
            <>
              <h3 className="var-title">{t.detail.variations}</h3>
              <div className="var-list" ref={listRef}>
                {variations.map((v) => (
                  <label key={v.id} className={`var-option${selected?.id === v.id ? ' active' : ''}`}>
                    <input
                      type="radio"
                      name="variation"
                      value={v.id}
                      checked={selected?.id === v.id}
                      onChange={() => setSelected(v)}
                    />
                    <span className="var-name">{v.variation_name}</span>
                    <span className="var-price">{money(v.variation_price)}</span>
                  </label>
                ))}
              </div>
              <p className="hint">{t.detail.variationsHint}</p>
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
            <button id="addBtn" className="btn btn-primary btn-lg" type="button" onClick={add}>{t.detail.addToCart}</button>
          </div>
          <Link className="view-cart-link" href="/cart">{t.detail.viewCart}</Link>
        </>
      )}
    </>
  );
}
