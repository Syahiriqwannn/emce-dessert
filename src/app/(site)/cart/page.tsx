import type { Metadata } from 'next';
import CartApp from '@/components/site/CartApp';
import { getSettings } from '@/lib/data';
import { setting, waNumber } from '@/lib/format';
import { getT } from '@/lib/i18n-server';
import { storeOrigin } from '@/lib/delivery';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.cart };
}

/** Cart page: review items, fill in order details, then send the order through WhatsApp. */
export default async function CartPage() {
  const [s, { t }] = await Promise.all([getSettings(), getT()]);
  const areas = setting(s, 'delivery_areas').split(',').map((a) => a.trim()).filter(Boolean);
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1>{t.cart.title}</h1><p>{t.cart.subtitle}</p></div>
      </section>

      <section className="section">
        <div className="container">
          <div id="cartApp">
            <CartApp wa={waNumber(s)} areas={areas} store={storeOrigin(s)} />
          </div>
        </div>
      </section>
    </>
  );
}
