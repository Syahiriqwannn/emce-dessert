import type { Metadata } from 'next';
import Link from 'next/link';
import FilterForm from '@/components/site/FilterForm';
import ProductCard from '@/components/site/ProductCard';
import { getCategories, searchProducts, type SortKey } from '@/lib/data';
import { validId } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.products };
}

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Product catalog: search, category filter, price sort. */
export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim() : '';
  const category = validId(sp.category);
  const sort: SortKey = sp.sort === 'price_asc' || sp.sort === 'price_desc' ? sp.sort : '';

  const [products, cats, { lang, t }] = await Promise.all([searchProducts(q, category, sort), getCategories(), getT()]);

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <h1>{t.products.title}</h1>
          <p>{t.products.subtitle}</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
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
