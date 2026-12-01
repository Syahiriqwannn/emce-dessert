import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Nl2br from '@/components/Nl2br';
import ProductBuyBox from '@/components/site/ProductBuyBox';
import ProductCard from '@/components/site/ProductCard';
import { getProduct, getRelatedProducts } from '@/lib/data';
import { priceLabel, productImage, validId } from '@/lib/format';

export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const id = validId((await params).id);
  const p = id ? await getProduct(id) : null;
  return { title: p ? p.product_name : 'Product not found' };
}

/** Product details: image, description, variations (selectable) + Add to Cart. */
export default async function ProductDetailsPage({ params }: { params: Params }) {
  const id = validId((await params).id);
  const p = id ? await getProduct(id) : null;
  if (!p) notFound();

  const related = await getRelatedProducts(p);
  const isNA = !p.is_active;

  return (
    <section className="section detail">
      <div className="container">
        <p className="breadcrumb">
          <Link href="/products">Products</Link> /{' '}
          <Link href={`/products?category=${p.category_id}`}>{p.category_name}</Link> /{' '}
          {p.product_name}
        </p>

        <div className="detail-grid">
          <div className={`detail-img${isNA ? ' is-unavailable' : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={productImage(p.image)} alt={p.product_name} />
            {isNA && <span className="na-badge">Not Available</span>}
          </div>

          <div className="detail-info">
            <span className="pill">{p.category_name}</span>
            <h1>{p.product_name}</h1>
            <ProductBuyBox
              id={p.id}
              name={p.product_name}
              isActive={p.is_active}
              priceLabel={priceLabel(p)}
              variations={p.variations}
            >
              <Nl2br text={p.description} />
            </ProductBuyBox>
          </div>
        </div>

        {related.length > 0 && (
          <>
            <div className="section-head mt-lg"><h2>You May Also Like</h2></div>
            <div className="grid products-grid">
              {related.map((r) => <ProductCard key={r.id} p={r} />)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
