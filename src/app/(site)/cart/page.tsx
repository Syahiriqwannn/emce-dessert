import type { Metadata } from 'next';
import AnimatedText from '@/components/site/AnimatedText';
import CartApp from '@/components/site/CartApp';
import { getSettings } from '@/lib/data';
import { waNumber } from '@/lib/format';
import { getT } from '@/lib/i18n-server';
import { storeOrigin } from '@/lib/delivery';
import { bookingInfo } from '@/lib/booking-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.cart };
}

/** Cart page: review items, fill in order details, then send the order through WhatsApp. */
export default async function CartPage() {
  const [s, { t }] = await Promise.all([getSettings(), getT()]);
  const booking = await bookingInfo(s);
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1><AnimatedText text={t.cart.title} /></h1><p>{t.cart.subtitle}</p></div>
      </section>

      <section className="section">
        <div className="container">
          <div id="cartApp">
            <CartApp wa={waNumber(s)} store={storeOrigin(s)} booking={booking} />
          </div>
        </div>
      </section>
    </>
  );
}
