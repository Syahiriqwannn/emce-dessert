import type { Metadata } from 'next';
import CategoriesManager from '@/components/admin/CategoriesManager';
import Flash from '@/components/admin/Flash';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail } from '@/lib/data';
import { validId } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Categories' };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminCategoriesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();

  const [catsRes, prodsRes] = await Promise.all([
    supabase.from('categories').select('id, category_name, description').order('id'),
    supabase.from('products').select('category_id'),
  ]);
  if (catsRes.error) fail('categories', catsRes.error);
  if (prodsRes.error) fail('products', prodsRes.error);

  const counts = new Map<number, number>();
  for (const p of prodsRes.data ?? []) {
    const k = Number(p.category_id);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const cats = (catsRes.data ?? []).map((c) => ({ ...c, id: Number(c.id), cnt: counts.get(Number(c.id)) ?? 0 }));

  const editId = validId(sp.edit);
  const editing = editId ? cats.find((c) => c.id === editId) ?? null : null;

  return (
    <>
      <Flash flash={flashFrom(sp)} />
      <CategoriesManager key={editing?.id ?? 'new'} cats={cats} editing={editing} />
    </>
  );
}
