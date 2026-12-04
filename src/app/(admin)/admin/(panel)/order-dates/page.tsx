import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
import SettingsForm from '@/components/admin/SettingsForm';
import { flashFrom, loadSettingsValues, requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Order Dates' };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Which dates customers can pick in the cart (lead time, daily limit, closed days). */
export default async function AdminOrderDatesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const initial = await loadSettingsValues(supabase);
  return (
    <div className="set-sub">
      <Flash flash={flashFrom(sp)} />
      <SettingsForm initial={initial} section="dates" back="/admin/order-dates" saved={sp.ok === 'settings_saved'} />
    </div>
  );
}
