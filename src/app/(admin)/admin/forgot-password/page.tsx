import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/admin/PasswordForms';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { absolute: 'Forgot Password | EMCÈ DESSERT' } };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ForgotPasswordPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <div className="login-body">
      <ForgotPasswordForm linkError={sp.error === 'link'} />
    </div>
  );
}
