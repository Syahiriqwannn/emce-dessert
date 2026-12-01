'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Category } from '@/lib/types';

interface Props {
  categories: Pick<Category, 'id' | 'category_name'>[];
  q: string;
  category: number | null;
  sort: string;
}

/** Search / category / sort filters. Selects submit automatically on change. */
export default function FilterForm({ categories, q, category, sort }: Props) {
  const router = useRouter();

  const submit = (form: HTMLFormElement) => {
    const fd = new FormData(form);
    const sp = new URLSearchParams();
    for (const key of ['q', 'category', 'sort']) {
      const v = String(fd.get(key) ?? '').trim();
      if (v) sp.set(key, v);
    }
    const qs = sp.toString();
    router.push(qs ? `/products?${qs}` : '/products');
  };

  return (
    <form
      key={`${q}|${category ?? ''}|${sort}`}
      className="filters"
      method="get"
      action="/products"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      <input type="search" name="q" defaultValue={q} placeholder="Search products by name…" aria-label="Search" />
      <select name="category" aria-label="Category" defaultValue={category ?? ''} onChange={(e) => submit(e.currentTarget.form!)}>
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{c.category_name}</option>
        ))}
      </select>
      <select name="sort" aria-label="Sort" defaultValue={sort} onChange={(e) => submit(e.currentTarget.form!)}>
        <option value="">Sort: Default</option>
        <option value="price_asc">Price: Low to High</option>
        <option value="price_desc">Price: High to Low</option>
      </select>
      <button className="btn btn-primary" type="submit">Search</button>
      {(q !== '' || category || sort !== '') && (
        <Link className="btn btn-outline" href="/products">Reset</Link>
      )}
    </form>
  );
}
