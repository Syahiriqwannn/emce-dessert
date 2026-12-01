import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
import SettingsForm from '@/components/admin/SettingsForm';
import { flashFrom, requireAdmin } from '@/lib/admin';
import { fail } from '@/lib/data';
import { SETTINGS_FIELDS } from '../../settings-fields';
import { optimiseAllImagesAction } from '../../actions';

export const dynamic = 'force-dynamic';
// "Optimise photos" may take a while when there are many photos
export const maxDuration = 120;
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
      <SettingsForm initial={initial} />

      <div className="card narrow settings-form">
        <h2>Optimise Photos</h2>
        <p className="hint">
          New photos are compressed automatically when you upload them. Press this once to also shrink
          photos that were uploaded earlier, so the website loads faster on phones. Photos look the same.
        </p>
        <form action={optimiseAllImagesAction} className="form-actions">
          <button className="btn btn-soft" type="submit">⚡ Optimise all product photos</button>
        </form>
      </div>
    </>
  );
}
