import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

// Only the admin area needs the session; the public site is anonymous.
export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
