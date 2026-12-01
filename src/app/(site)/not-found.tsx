import Link from 'next/link';
import { getT } from '@/lib/i18n-server';

export default async function NotFound() {
  const { t } = await getT();
  return (
    <section className="section">
      <div className="container empty">
        <div className="empty-icon">🧁</div>
        <h3>{t.detail.notFoundTitle}</h3>
        <p>{t.detail.notFoundText}</p>
        <Link className="btn btn-primary" href="/products">{t.detail.back}</Link>
      </div>
    </section>
  );
}
