import type { Metadata, Viewport } from 'next';
import './admin.css';
import { fontVariables } from '../fonts';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { template: '%s | Admin - EMCÈ DESSERT', default: 'Admin - EMCÈ DESSERT' },
  robots: { index: false, follow: false },
  icons: { icon: '/placeholder.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#133524',
};

/** Root layout for /admin/* (separate from the public site so admin.css never mixes with site.css). */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="admin">{children}</body>
    </html>
  );
}
