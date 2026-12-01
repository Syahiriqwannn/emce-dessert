import AdminShell from '@/components/admin/AdminShell';
import { requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

/** Every page in this group requires an admin session. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  return <AdminShell userLabel={user.email ?? 'admin'}>{children}</AdminShell>;
}
