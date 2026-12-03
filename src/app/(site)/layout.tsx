import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './site.css';
import { fontVariables } from '../fonts';
import Navbar from '@/components/site/Navbar';
import RevealObserver from '@/components/site/RevealObserver';
import { LangProvider } from '@/components/LangProvider';
import { getSettings } from '@/lib/data';
import { getT } from '@/lib/i18n-server';
import { setting, waGeneral } from '@/lib/format';
import { siteUrl } from '@/lib/site';
import { Analytics } from '@vercel/analytics/next';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1f4d36',
};

export async function generateMetadata(): Promise<Metadata> {
  const [s, { lang, t }] = await Promise.all([getSettings(), getT()]);
  const biz = setting(s, 'business_name', 'EMCÈ DESSERT');
  const description =
    lang === 'ms'
      ? `${setting(s, 'tagline', 'TASTE & SHARE')} - kek dan pencuci mulut buatan sendiri di ${setting(s, 'business_location', 'Bazar MARA, Tongkang Pechah')}. Tempah melalui WhatsApp.`
      : `${setting(s, 'tagline', 'TASTE & SHARE')} - homemade cakes and desserts at ${setting(s, 'business_location', 'Bazar MARA, Tongkang Pechah')}. Order via WhatsApp.`;
  return {
    metadataBase: new URL(siteUrl()),
    title: { template: `%s | ${biz}`, default: `${t.meta.home} | ${biz}` },
    description,
    // Link previews on WhatsApp / Facebook / Telegram
    openGraph: {
      type: 'website',
      siteName: biz,
      locale: lang === 'ms' ? 'ms_MY' : 'en_MY',
      title: biz,
      description,
      images: [{ url: '/og.jpg', width: 1200, height: 630, alt: biz }],
    },
    twitter: { card: 'summary_large_image', images: ['/og.jpg'] },
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [s, { lang, t }] = await Promise.all([getSettings(), getT()]);
  const wa = waGeneral(s);
  return (
    <html lang={lang} className={fontVariables} data-scroll-behavior="smooth">
      <body>
        <LangProvider lang={lang}>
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
                <h4>{t.footer.explore}</h4>
                <Link href="/">{t.nav.home}</Link>
                <Link href="/products">{t.nav.products}</Link>
                <Link href="/about">{t.nav.about}</Link>
                <Link href="/contact">{t.nav.contact}</Link>
                <Link href="/track">{t.nav.track}</Link>
              </div>
              <div>
                <h4>{t.footer.order}</h4>
                <p className="footer-text">{t.footer.pickup}<br />{setting(s, 'opening_hours')}</p>
                <a className="btn btn-wa btn-sm" target="_blank" rel="noopener" href={wa}>{t.footer.orderWa}</a>
              </div>
            </div>
            <div className="footer-bottom">
              <div className="container">
                &copy; {new Date().getFullYear()} {setting(s, 'business_name', 'EMCÈ DESSERT')}. {t.footer.rights}
              </div>
            </div>
          </footer>
          <RevealObserver />
        </LangProvider>
        {/* Visitor stats (enable "Web Analytics" in the Vercel dashboard). No cookies. */}
        <Analytics />
      </body>
    </html>
  );
}
