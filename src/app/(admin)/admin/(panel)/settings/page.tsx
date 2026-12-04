import type { Metadata } from 'next';
import Flash from '@/components/admin/Flash';
import SettingsForm, { BackupPanel, SettingsBack, SettingsMenu } from '@/components/admin/SettingsForm';
import { SETTINGS_SECTIONS } from '../../settings-fields';
import { flashFrom, loadSettingsValues, requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Website Settings' };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Settings home is a list menu; ?section=<id> opens one group on its own. */
export default async function AdminSettingsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const id = typeof sp.section === 'string' ? sp.section : '';
  const section = SETTINGS_SECTIONS.find((s) => s.id === id && s.id !== 'dates');

  if (id === 'backup') {
    return (
      <div className="set-sub">
        <SettingsBack />
        <BackupPanel />
      </div>
    );
  }
  if (!section) {
    return (
      <div className="set-sub">
        <Flash flash={flashFrom(sp)} />
        <SettingsMenu />
      </div>
    );
  }

  const initial = await loadSettingsValues(supabase);
  return (
    <div className="set-sub">
      <SettingsBack />
      <Flash flash={flashFrom(sp)} />
      <SettingsForm
        initial={initial}
        section={section.id}
        back={`/admin/settings?section=${section.id}`}
        saved={sp.ok === 'settings_saved'}
      />
    </div>
  );
}
