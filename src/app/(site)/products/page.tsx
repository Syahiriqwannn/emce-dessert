import type { Metadata } from 'next';
import Link from 'next/link';
import FilterForm from '@/components/site/FilterForm';
import ProductCard from '@/components/site/ProductCard';
import { getCategories, searchProducts, type SortKey } from '@/lib/data';
import { validId } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Products' };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Product catalog: search, category filter, price sort. */
export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim() : '';
  const category = validId(sp.category);
  const sort: SortKey = sp.sort === 'price_asc' || sp.sort === 'price_desc' ? sp.sort : '';

  const [products, cats] = await Promise.all([searchProducts(q, category, sort), getCategories()]);

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <h1>Our Products</h1>
          <p>Browse our cakes and desserts, add them to your cart, then order through WhatsApp.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <FilterForm categories={cats} q={q} category={category} sort={sort} />

          <p className="result-count">{products.length} product{products.length === 1 ? '' : 's'} found</p>

          {!products.length ? (
            <div className="empty">
              <div className="empty-icon">🧁</div>
              <h3>No products found</h3>
              <p>We couldn&apos;t find anything matching your search. Try another keyword or category.</p>
              <Link className="btn btn-primary" href="/products">View all products</Link>
            </div>
          ) : (
            <div className="grid products-grid">
              {products.map((p) => <ProductCard key={p.id} p={p} />)}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
