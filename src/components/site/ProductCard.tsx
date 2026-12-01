import Link from 'next/link';
import type { Product } from '@/lib/types';
import { priceLabel, productImage, strimwidth } from '@/lib/format';
import { DICTS, type Lang } from '@/lib/i18n';
import AddToCartButton from './AddToCartButton';

/** Reusable product card. Inactive products stay visible, blurred and marked "Sold Out". */
export default function ProductCard({ p, lang }: { p: Product; lang: Lang }) {
  const t = DICTS[lang];
  const na = !p.is_active;
  const href = `/products/${p.id}`;
  const hasOptions = p.variations.length > 0 || p.addons.length > 0;
  return (
    <article className={`product-card reveal${na ? ' is-unavailable' : ''}`}>
      <Link className="pc-img" href={href}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={productImage(p.image)} alt={p.product_name} loading="lazy" />
        {na && <span className="na-badge">{t.card.soldOut}</span>}
      </Link>
      <div className="pc-body">
        <span className="pill">{p.category_name}</span>
        <h3><Link href={href}>{p.product_name}</Link></h3>
        <p className="pc-desc">{strimwidth(p.description, 95)}</p>
        <div className="pc-price">{priceLabel(p, lang)}</div>
        <div className="pc-actions">
          <Link className="btn btn-outline btn-sm" href={href}>{t.card.viewDetails}</Link>
          {na ? (
            <button className="btn btn-disabled btn-sm" type="button" disabled>{t.card.soldOut}</button>
          ) : hasOptions ? (
            <Link className="btn btn-primary btn-sm" href={href}>{t.card.chooseOption}</Link>
          ) : (
            <AddToCartButton id={p.id} name={p.product_name} />
          )}
        </div>
      </div>
    </article>
  );
}
