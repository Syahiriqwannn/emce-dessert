import Link from 'next/link';
import type { Product } from '@/lib/types';
import { priceLabel, productImage, strimwidth } from '@/lib/format';
import { DICTS, type Lang } from '@/lib/i18n';
import AddToCartButton from './AddToCartButton';

/**
 * Reusable product card. The whole card is clickable and opens the product page
 * (options + add to cart). Inactive products stay visible, blurred and marked "Sold Out".
 */
export default function ProductCard({ p, lang }: { p: Product; lang: Lang }) {
  const t = DICTS[lang];
  const na = !p.is_active;
  const href = `/products/${p.id}`;
  const hasOptions = p.variations.length > 0 || p.addons.length > 0;
  return (
    <article className={`product-card is-clickable reveal${na ? ' is-unavailable' : ''}`}>
      <div className="pc-img">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={productImage(p.image)} alt={p.product_name} loading="lazy" />
        {na && <span className="na-badge">{t.card.soldOut}</span>}
      </div>
      <div className="pc-body">
        <span className="pill">{p.category_name}</span>
        {/* Stretched link: its ::after covers the whole card */}
        <h3><Link className="pc-link" href={href}>{p.product_name}</Link></h3>
        <p className="pc-desc">{strimwidth(p.description, 95)}</p>
        <div className="pc-foot">
          <div className="pc-price">{priceLabel(p, lang)}</div>
          {/* Quick add stays for simple products (sits above the card link) */}
          {!na && !hasOptions && <div className="pc-quick"><AddToCartButton id={p.id} name={p.product_name} /></div>}
        </div>
      </div>
    </article>
  );
}
