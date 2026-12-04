import SettingsSkeleton from '@/components/admin/SettingsSkeleton';

/** Shown while opening Settings from another admin page. */
export default function SettingsLoading() {
  return <SettingsSkeleton kind="menu" />;
}
