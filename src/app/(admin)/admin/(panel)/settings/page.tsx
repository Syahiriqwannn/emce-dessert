import type { Metadata } from 'next';
import { Suspense } from 'react';
import Flash from '@/components/admin/Flash';
import SettingsForm, { BackupPanel, SettingsBack, SettingsMenu } from '@/components/admin/SettingsForm';
import SettingsSkeleton from '@/components/admin/SettingsSkeleton';
import { SETTINGS_SECTIONS } from '../../settings-fields';
import { flashFrom, loadSettingsValues, requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Website Settings' };

type SP = Promise<Record<string, string | string[] | undefined>>;
type Params = Record<string, string | string[] | undefined>;

/** Settings home is a list menu; ?section=<id> opens one group on its own. */
export default async function AdminSettingsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const id = typeof sp.section === 'string' ? sp.section : '';
  // Keyed by section: switching between the menu and a group (only the ?section= changes,
  // so loading.tsx doesn't run again) shows the skeleton while the new view loads.
  return (
    <Suspense key={id} fallback={<SettingsSkeleton kind={id ? 'form' : 'menu'} />}>
      <SettingsView sp={sp} id={id} />
    </Suspense>
  );
}

async function SettingsView({ sp, id }: { sp: Params; id: string }) {
  const { supabase } = await requireAdmin();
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
