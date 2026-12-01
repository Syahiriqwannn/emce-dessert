import Link from 'next/link';
import type { Product } from '@/lib/types';
import { priceLabel, productImage, strimwidth } from '@/lib/format';
import AddToCartButton from './AddToCartButton';

/**
 * Reusable product card.
 * Inactive products are blurred and marked "Not Available" (only visible to
 * the public if RLS allows it; by default the public only sees active ones).
 */
export default function ProductCard({ p }: { p: Product }) {
  const na = !p.is_active;
  const href = `/products/${p.id}`;
  return (
    <article className={`product-card reveal${na ? ' is-unavailable' : ''}`}>
      <Link className="pc-img" href={href}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={productImage(p.image)} alt={p.product_name} loading="lazy" />
        {na && <span className="na-badge">Not Available</span>}
      </Link>
      <div className="pc-body">
        <span className="pill">{p.category_name}</span>
        <h3><Link href={href}>{p.product_name}</Link></h3>
        <p className="pc-desc">{strimwidth(p.description, 95)}</p>
        <div className="pc-price">{priceLabel(p)}</div>
        <div className="pc-actions">
          <Link className="btn btn-outline btn-sm" href={href}>View Details</Link>
          {na ? (
            <button className="btn btn-disabled btn-sm" type="button" disabled>Not Available</button>
          ) : p.variations.length ? (
            <Link className="btn btn-primary btn-sm" href={href}>Choose Option</Link>
          ) : (
            <AddToCartButton id={p.id} name={p.product_name} />
          )}
        </div>
      </div>
    </article>
  );
}
