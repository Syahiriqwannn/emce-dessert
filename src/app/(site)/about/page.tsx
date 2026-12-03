import { COD_BASE, COD_EXTRA, COD_RADIUS_KM } from '@/lib/delivery';
import type { Metadata } from 'next';
import AnimatedText from '@/components/site/AnimatedText';
import Link from 'next/link';
import Nl2br from '@/components/Nl2br';
import { getSettings } from '@/lib/data';
import { setting } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.about };
}

export default async function AboutPage() {
  const [s, { t }] = await Promise.all([getSettings(), getT()]);
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1><AnimatedText text={t.about.title} /></h1><p>{setting(s, 'tagline', 'TASTE & SHARE')}</p></div>
      </section>

      <section className="section">
        <div className="container split">
          <div className="split-art reveal"><div className="badge-circle"><span>Emcè</span><small>Dessert</small></div></div>
          <div className="reveal">
            <span className="eyebrow dark">{t.about.storyEyebrow}</span>
            <h2>{setting(s, 'business_name', 'EMCÈ DESSERT')}</h2>
            <p><Nl2br text={setting(s, 'business_description')} /></p>
            <p>{t.about.extra}</p>
          </div>
        </div>
      </section>

      <section className="section section-beige">
        <div className="container">
          <div className="grid info-cards">
            <div className="info-card reveal"><div className="ic">📍</div><h3>{t.about.location}</h3><p>{setting(s, 'business_location')}</p></div>
            <div className="info-card reveal"><div className="ic">🕒</div><h3>{t.about.pickup}</h3><p>{setting(s, 'opening_hours')}</p></div>
            <div className="info-card reveal">
              <div className="ic">🛵</div><h3>{t.about.delivery}</h3>
              <p>{setting(s, 'delivery_time')}<br />{t.about.fee}: {t.cart.codShort(COD_RADIUS_KM, COD_BASE, COD_BASE + COD_EXTRA)}</p>
            </div>
          </div>
          <div className="center mt"><Link className="btn btn-primary" href="/products">{t.about.seeMenu}</Link></div>
        </div>
      </section>
    </>
  );
}
