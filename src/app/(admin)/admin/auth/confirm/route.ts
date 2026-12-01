import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * Opened from the password-reset email. Verifies the link, signs the admin in
 * (a short "recovery" session), then sends them to the new-password page.
 *
 * Supports both link styles:
 *  - ?token_hash=...&type=recovery  (recommended email template - works on any device)
 *  - ?code=...                      (Supabase default - only works in the same browser)
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const next = sp.get('next') ?? '/admin/reset-password';
  const safeNext = next.startsWith('/admin/') ? next : '/admin/reset-password';

  const supabase = await createClient();
  let ok = false;

  const tokenHash = sp.get('token_hash');
  const type = sp.get('type') as EmailOtpType | null;
  const code = sp.get('code');

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const dest = request.nextUrl.clone();
  dest.search = '';
  if (ok) {
    dest.pathname = safeNext;
  } else {
    dest.pathname = '/admin/forgot-password';
    dest.searchParams.set('error', 'link');
  }
  return NextResponse.redirect(dest);
}
