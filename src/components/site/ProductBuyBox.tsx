'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { addToCart, toast } from '@/lib/cart';
import { money } from '@/lib/format';
import type { Variation } from '@/lib/types';

interface Props {
  id: number;
  name: string;
  isActive: boolean;
  priceLabel: string;
  variations: Variation[];
  children: React.ReactNode; // the description
}

/** Price display + variation picker + quantity + Add to Cart (product details page). */
export default function ProductBuyBox({ id, name, isActive, priceLabel, variations, children }: Props) {
  const [selected, setSelected] = useState<Variation | null>(null);
  const [qty, setQty] = useState('1');
  const listRef = useRef<HTMLDivElement>(null);

  const clamp = (v: string | number) => {
    let q = parseInt(String(v), 10);
    if (!q || q < 1) q = 1;
    if (q > 99) q = 99;
    return q;
  };

  const add = () => {
    let vid = 0;
    let label = name;
    if (variations.length) {
      if (!selected) {
        toast('Please select a size / variation first.');
        listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      vid = selected.id;
      label += ` (${selected.variation_name})`;
    }
    const q = clamp(qty);
    setQty(String(q));
    addToCart(id, vid, q);
    toast(`✓ ${label} added`, true);
  };

  return (
    <>
      <div className="detail-price" id="priceDisplay">
        {selected ? money(selected.variation_price) : priceLabel}
      </div>

      <p className="detail-desc">{children}</p>

      {!isActive ? (
        <div className="na-note">This product is currently not available. Please check back later.</div>
      ) : variations.length > 0 ? (
        <>
          <h3 className="var-title">Available sizes &amp; variations</h3>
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
          <p className="hint">Select an option, then add it to your cart.</p>
        </>
      ) : null}

      {!isActive ? (
        <button className="btn btn-disabled btn-lg" type="button" disabled>Not Available</button>
      ) : (
        <>
          <div className="add-row">
            <div className="qty-box" aria-label="Quantity">
              <button type="button" id="qtyMinus" aria-label="Decrease" onClick={() => setQty(String(clamp(clamp(qty) - 1)))}>−</button>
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
              <button type="button" id="qtyPlus" aria-label="Increase" onClick={() => setQty(String(clamp(clamp(qty) + 1)))}>+</button>
            </div>
            <button id="addBtn" className="btn btn-primary btn-lg" type="button" onClick={add}>Add to Cart</button>
          </div>
          <Link className="view-cart-link" href="/cart">View cart →</Link>
        </>
      )}
    </>
  );
}
