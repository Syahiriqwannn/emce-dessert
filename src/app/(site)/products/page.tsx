import type { Metadata } from 'next';
import AnimatedText from '@/components/site/AnimatedText';
import Link from 'next/link';
import FilterForm from '@/components/site/FilterForm';
import ProductCard from '@/components/site/ProductCard';
import { getCategoriesWithCounts, getSettings, searchProducts, type SortKey } from '@/lib/data';
import { categoryIcon, validId, waGeneral } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.products };
}

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Product landing + catalog: search, category filter, price sort. */
export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim() : '';
  const category = validId(sp.category);
  const sort: SortKey = sp.sort === 'price_asc' || sp.sort === 'price_desc' ? sp.sort : '';

  const [products, cats, s, { lang, t }] = await Promise.all([
    searchProducts(q, category, sort),
    getCategoriesWithCounts(),
    getSettings(),
    getT(),
  ]);
  const filtering = q !== '' || category !== null || sort !== '';

  return (
    <>
      {filtering ? (
        <section className="page-banner">
          <div className="container">
            <h1><AnimatedText text={t.products.title} /></h1>
            <p>{t.products.subtitle}</p>
          </div>
        </section>
      ) : (
        <section className="shop-landing">
          <div className="container shop-landing-inner">
            <div className="shop-landing-copy">
              <span className="eyebrow">{t.products.landingEyebrow}</span>
              <h1><AnimatedText text={t.products.landingTitle} delay={150} step={55} /></h1>
              <p>{t.products.landingText}</p>
              <div className="shop-landing-cta">
                <a className="btn btn-cream btn-lg" href="#menu">{t.products.browseMenu}</a>
                <a className="btn btn-ghost-light btn-lg" href={waGeneral(s)} target="_blank" rel="noopener">{t.products.orderWa}</a>
              </div>
              <ul className="shop-perks">
                {t.products.perks.map((p) => <li key={p}>✓ {p}</li>)}
              </ul>
            </div>
            {cats.length > 0 && (
              <div className="shop-landing-cats">
                <span className="shop-cats-title">{t.products.shopBy}</span>
                <div className="shop-cats">
                  {cats.map((c) => (
                    <Link key={c.id} href={`/products?category=${c.id}#menu`} className="shop-cat">
                      <span className="shop-cat-icon">{categoryIcon(c.category_name)}</span>
                      <span className="shop-cat-name">{c.category_name}</span>
                      <small>{t.home.productCount(c.cnt)}</small>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="section" id="menu">
        <div className="container">
          {!filtering && <div className="section-head"><h2>{t.products.menuTitle}</h2></div>}
          <FilterForm categories={cats} q={q} category={category} sort={sort} />

          <p className="result-count">{t.products.found(products.length)}</p>

          {!products.length ? (
            <div className="empty">
              <div className="empty-icon">🧁</div>
              <h3>{t.products.noneTitle}</h3>
              <p>{t.products.noneText}</p>
              <Link className="btn btn-primary" href="/products">{t.products.viewAll}</Link>
            </div>
          ) : (
            <div className="grid products-grid">
              {products.map((p) => <ProductCard key={p.id} p={p} lang={lang} />)}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
