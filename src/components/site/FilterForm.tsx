'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Category } from '@/lib/types';
import { useT } from '@/components/LangProvider';

interface Props {
  categories: Pick<Category, 'id' | 'category_name'>[];
  q: string;
  category: number | null;
  sort: string;
}

/** Search / category / sort filters. Selects submit automatically on change. */
export default function FilterForm({ categories, q, category, sort }: Props) {
  const router = useRouter();
  const { t } = useT();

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
      <input type="search" name="q" defaultValue={q} placeholder={t.products.searchPh} aria-label={t.products.search} />
      <select name="category" aria-label={t.products.category} defaultValue={category ?? ''} onChange={(e) => submit(e.currentTarget.form!)}>
        <option value="">{t.products.allCats}</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{c.category_name}</option>
        ))}
      </select>
      <select name="sort" aria-label={t.products.sort} defaultValue={sort} onChange={(e) => submit(e.currentTarget.form!)}>
        <option value="">{t.products.sortDefault}</option>
        <option value="price_asc">{t.products.sortAsc}</option>
        <option value="price_desc">{t.products.sortDesc}</option>
      </select>
      <button className="btn btn-primary" type="submit">{t.products.search}</button>
      {(q !== '' || category || sort !== '') && (
        <Link className="btn btn-outline" href="/products">{t.products.reset}</Link>
      )}
    </form>
  );
}
