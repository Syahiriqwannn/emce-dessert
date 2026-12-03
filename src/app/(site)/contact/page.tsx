import { COD_BASE, COD_EXTRA, COD_RADIUS_KM } from '@/lib/delivery';
import type { Metadata } from 'next';
import AnimatedText from '@/components/site/AnimatedText';
import { getSettings } from '@/lib/data';
import { setting, waGeneral } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.contact };
}

export default async function ContactPage() {
  const [s, { t }] = await Promise.all([getSettings(), getT()]);
  const areas = setting(s, 'delivery_areas').split(',').map((a) => a.trim()).filter(Boolean);
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1><AnimatedText text={t.contact.title} /></h1><p>{t.contact.subtitle}</p></div>
      </section>

      <section className="section">
        <div className="container">
          <div className="contact-cta reveal">
            <h2>{t.contact.ctaTitle}</h2>
            <p>{t.contact.ctaText}</p>
            <a className="btn btn-wa btn-lg" target="_blank" rel="noopener" href={waGeneral(s)}>{t.home.chatWa}</a>
          </div>

          <div className="grid info-cards mt">
            <div className="info-card reveal">
              <div className="ic">📍</div><h3>{t.contact.address}</h3>
              <p>{setting(s, 'business_location')}</p>
            </div>
            <div className="info-card reveal">
              <div className="ic">🛵</div><h3>{t.contact.deliveryInfo}</h3>
              <p className="small-label">{t.contact.areas}</p>
              <div className="chips">{areas.map((a) => <span key={a} className="chip">{a}</span>)}</div>
              <p><strong>{t.contact.fee}</strong> {t.cart.codShort(COD_RADIUS_KM, COD_BASE, COD_BASE + COD_EXTRA)}</p>
              <p><strong>{t.contact.time}</strong> {setting(s, 'delivery_time')}</p>
            </div>
            <div className="info-card reveal">
              <div className="ic">🏪</div><h3>{t.contact.pickup}</h3>
              <p>{setting(s, 'business_location')}</p>
              <p>{setting(s, 'opening_hours')}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
