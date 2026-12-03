import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ResetPasswordForm } from '@/components/admin/PasswordForms';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { absolute: 'Set New Password | EMCÈ DESSERT' } };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Reached from the reset email (recovery session) or "Change Password" in Admin > Settings. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/admin/forgot-password?error=link');

  return (
    <div className="login-body">
      <ResetPasswordForm email={user.email ?? ''} done={sp.done === '1'} />
    </div>
  );
}
