import type { Metadata } from 'next';
import Link from 'next/link';
import Nl2br from '@/components/Nl2br';
import { getSettings } from '@/lib/data';
import { setting } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'About Us' };

export default async function AboutPage() {
  const s = await getSettings();
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1>About Us</h1><p>{setting(s, 'tagline', 'TASTE & SHARE')}</p></div>
      </section>

      <section className="section">
        <div className="container split">
          <div className="split-art reveal"><div className="badge-circle"><span>Emcè</span><small>Dessert</small></div></div>
          <div className="reveal">
            <span className="eyebrow dark">Our story</span>
            <h2>{setting(s, 'business_name', 'EMCÈ DESSERT')}</h2>
            <p><Nl2br text={setting(s, 'business_description')} /></p>
            <p>Every order is made fresh, from rich fudgy brownies and creamy burnt cheesecake to custom decoration cakes for your special days.</p>
          </div>
        </div>
      </section>

      <section className="section section-beige">
        <div className="container">
          <div className="grid info-cards">
            <div className="info-card reveal"><div className="ic">📍</div><h3>Location</h3><p>{setting(s, 'business_location')}</p></div>
            <div className="info-card reveal"><div className="ic">🕒</div><h3>Self-Pickup / Walk-in</h3><p>{setting(s, 'opening_hours')}</p></div>
            <div className="info-card reveal">
              <div className="ic">🛵</div><h3>Delivery</h3>
              <p>{setting(s, 'delivery_time')}<br />Fee: {setting(s, 'delivery_fee')}</p>
            </div>
          </div>
          <div className="center mt"><Link className="btn btn-primary" href="/products">See Our Menu</Link></div>
        </div>
      </section>
    </>
  );
}
