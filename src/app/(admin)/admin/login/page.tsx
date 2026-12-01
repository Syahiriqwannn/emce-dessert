import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import LoginForm from '@/components/admin/LoginForm';
import { getAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { absolute: 'Admin Login | EMCÈ DESSERT' } };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminLoginPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { user, isAdmin } = await getAdmin();
  if (user && isAdmin) redirect('/admin');

  const notice = sp.denied ? 'This account does not have admin access.' : '';
  return (
    <div className="login-body">
      <LoginForm notice={notice} />
    </div>
  );
}
