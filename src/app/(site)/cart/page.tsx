import type { Metadata } from 'next';
import CartApp from '@/components/site/CartApp';
import { getSettings } from '@/lib/data';
import { waNumber } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My Cart' };

/** Cart page: review items, then send the order through WhatsApp. */
export default async function CartPage() {
  const s = await getSettings();
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1>My Cart</h1><p>Check your items, then send your order through WhatsApp.</p></div>
      </section>

      <section className="section">
        <div className="container">
          <div id="cartApp">
            <CartApp wa={waNumber(s)} />
          </div>
        </div>
      </section>
    </>
  );
}
