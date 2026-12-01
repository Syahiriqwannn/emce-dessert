import type { Metadata } from 'next';
import { getSettings } from '@/lib/data';
import { setting, waGeneral } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Contact' };

export default async function ContactPage() {
  const s = await getSettings();
  const areas = setting(s, 'delivery_areas').split(',').map((a) => a.trim()).filter(Boolean);
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1>Contact Us</h1><p>Order or ask us anything through WhatsApp.</p></div>
      </section>

      <section className="section">
        <div className="container">
          <div className="contact-cta reveal">
            <h2>Ready to order?</h2>
            <p>Send us a message on WhatsApp and we will reply as soon as we can.</p>
            <a className="btn btn-wa btn-lg" target="_blank" rel="noopener" href={waGeneral(s)}>Chat on WhatsApp</a>
          </div>

          <div className="grid info-cards mt">
            <div className="info-card reveal">
              <div className="ic">📍</div><h3>Business Address</h3>
              <p>{setting(s, 'business_location')}</p>
            </div>
            <div className="info-card reveal">
              <div className="ic">🛵</div><h3>Delivery Information</h3>
              <p className="small-label">Delivery areas</p>
              <div className="chips">{areas.map((a) => <span key={a} className="chip">{a}</span>)}</div>
              <p><strong>Fee:</strong> {setting(s, 'delivery_fee')}</p>
              <p><strong>Time:</strong> {setting(s, 'delivery_time')}</p>
            </div>
            <div className="info-card reveal">
              <div className="ic">🏪</div><h3>Self-Pickup / Walk-in</h3>
              <p>{setting(s, 'business_location')}</p>
              <p>{setting(s, 'opening_hours')}</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
