import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Nl2br from '@/components/Nl2br';
import ProductBuyBox from '@/components/site/ProductBuyBox';
import ProductCard from '@/components/site/ProductCard';
import ProductGallery from '@/components/site/ProductGallery';
import { getProduct, getRelatedProducts, getSettings } from '@/lib/data';
import { priceLabel, productImage, strimwidth, validId, waNumber } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const id = validId((await params).id);
  const [p, { lang, t }] = await Promise.all([id ? getProduct(id) : null, getT()]);
  if (!p) return { title: t.meta.notFound, robots: { index: false } };

  // Share preview: product photo + name + price (e.g. "Brownies 10pcs - Dari RM10")
  const description = strimwidth(`${priceLabel(p, lang)} · ${p.description ?? ''}`, 160);
  const images = p.image ? [{ url: productImage(p.image), alt: p.product_name }] : [{ url: '/og.jpg', width: 1200, height: 630 }];
  return {
    title: p.product_name,
    description,
    alternates: { canonical: `/products/${p.id}` },
    openGraph: { title: p.product_name, description, images, url: `/products/${p.id}` },
    twitter: { card: 'summary_large_image', images: images.map((i) => i.url) },
  };
}

/** Product details: image, description, variations, add-ons + Add to Cart. */
export default async function ProductDetailsPage({ params }: { params: Params }) {
  const id = validId((await params).id);
  const p = id ? await getProduct(id) : null;
  if (!p) notFound();

  const [related, s, { lang, t }] = await Promise.all([getRelatedProducts(p), getSettings(), getT()]);
  const isNA = !p.is_active;
  const askText =
    lang === 'ms'
      ? `Hai EMCE DESSERT, bila ${p.product_name} akan ada semula?`
      : `Hello EMCE DESSERT, when will ${p.product_name} be available again?`;
  const askWaHref = `https://wa.me/${waNumber(s)}?text=${encodeURIComponent(askText)}`;

  return (
    <section className="section detail">
      <div className="container">
        <p className="breadcrumb">
          <Link href="/products">{t.detail.products}</Link> /{' '}
          <Link href={`/products?category=${p.category_id}`}>{p.category_name}</Link> /{' '}
          {p.product_name}
        </p>

        <div className="detail-grid">
          <ProductGallery
            images={[productImage(p.image), ...p.images.map((im) => productImage(im.image))]}
            alt={p.product_name}
            soldOut={isNA}
            soldOutLabel={t.card.soldOut}
          />

          <div className="detail-info">
            <span className="pill">{p.category_name}</span>
            <h1>{p.product_name}</h1>
            <ProductBuyBox
              id={p.id}
              name={p.product_name}
              isActive={p.is_active}
              price={p.price}
              priceLabel={priceLabel(p, lang)}
              variations={p.variations}
              addons={p.addons}
              askWaHref={askWaHref}
            >
              <Nl2br text={p.description} />
            </ProductBuyBox>
          </div>
        </div>

        {related.length > 0 && (
          <>
            <div className="section-head mt-lg"><h2>{t.detail.related}</h2></div>
            <div className="grid products-grid">
              {related.map((r) => <ProductCard key={r.id} p={r} lang={lang} />)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
