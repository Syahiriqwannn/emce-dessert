import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './site.css';
import Navbar from '@/components/site/Navbar';
import RevealObserver from '@/components/site/RevealObserver';
import { getSettings } from '@/lib/data';
import { setting, waGeneral } from '@/lib/format';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1f4d36',
};

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const biz = setting(s, 'business_name', 'EMCÈ DESSERT');
  return {
    title: { template: `%s | ${biz}`, default: `Home | ${biz}` },
    description: `${setting(s, 'tagline', 'TASTE & SHARE')} - homemade cakes and desserts at Bazar MARA, Tongkang Pechah.`,
    icons: { icon: '/placeholder.svg' },
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const wa = waGeneral(s);
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Poppins:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Navbar waHref={wa} />
        <main>{children}</main>
        <footer className="footer">
          <div className="container footer-grid">
            <div>
              <div className="logo logo-light"><span className="logo-main">Emcè</span><span className="logo-sub">Dessert</span></div>
              <p className="footer-tag">{setting(s, 'tagline', 'TASTE & SHARE')}</p>
              <p className="footer-text">{setting(s, 'business_location')}</p>
            </div>
            <div>
              <h4>Explore</h4>
              <Link href="/">Home</Link>
              <Link href="/products">Products</Link>
              <Link href="/about">About Us</Link>
              <Link href="/contact">Contact</Link>
            </div>
            <div>
              <h4>Order</h4>
              <p className="footer-text">Self-pickup / walk-in:<br />{setting(s, 'opening_hours')}</p>
              <a className="btn btn-wa btn-sm" target="_blank" rel="noopener" href={wa}>Order via WhatsApp</a>
            </div>
          </div>
          <div className="footer-bottom">
            <div className="container">
              &copy; {new Date().getFullYear()} {setting(s, 'business_name', 'EMCÈ DESSERT')}. All rights reserved.
            </div>
          </div>
        </footer>
        <RevealObserver />
      </body>
    </html>
  );
}
