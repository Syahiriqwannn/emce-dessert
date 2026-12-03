import type { Metadata } from 'next';
import AnimatedText from '@/components/site/AnimatedText';
import TrackOrder from '@/components/site/TrackOrder';
import { getSettings } from '@/lib/data';
import { waNumber } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.track, robots: { index: false } };
}

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Customers check their order status with the order number + phone number. */
export default async function TrackPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [s, { t }] = await Promise.all([getSettings(), getT()]);
  const order = typeof sp.order === 'string' && /^\d{1,12}$/.test(sp.order) ? sp.order : '';
  return (
    <>
      <section className="page-banner">
        <div className="container"><h1><AnimatedText text={t.track.title} /></h1><p>{t.track.subtitle}</p></div>
      </section>
      <section className="section">
        <div className="container">
          <TrackOrder initialOrder={order} wa={waNumber(s)} />
        </div>
      </section>
    </>
  );
}
