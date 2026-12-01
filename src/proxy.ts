import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

/** Next.js 16 "proxy" (formerly middleware): refreshes the admin session and guards /admin. */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Only the admin area needs the session; the public site is anonymous.
export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
