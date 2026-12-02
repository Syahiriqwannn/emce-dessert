import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
import SettingsForm from '@/components/admin/SettingsForm';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail } from '@/lib/data';
import { SETTINGS_FIELDS } from '../../settings-fields';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Website Settings' };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminSettingsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from('settings').select('setting_key, setting_value');
  if (error) fail('settings', error);

  const all = new Map((data ?? []).map((r) => [r.setting_key as string, (r.setting_value as string | null) ?? '']));
  const initial: Record<string, string> = {};
  for (const f of SETTINGS_FIELDS) initial[f.key] = all.get(f.key) ?? '';

  return (
    <>
      <Flash flash={flashFrom(sp)} />
      <SettingsForm initial={initial} saved={sp.ok === 'settings_saved'} />

    </>
  );
}
