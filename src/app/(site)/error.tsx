'use client';
import { useT } from '@/components/LangProvider';

export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT();
  return (
    <section className="section">
      <div className="container empty">
        <div className="empty-icon">🧁</div>
        <h3>{t.error.title}</h3>
        <p>{t.error.text}</p>
        <button className="btn btn-primary" type="button" onClick={() => reset()}>{t.error.retry}</button>
      </div>
    </section>
  );
}
