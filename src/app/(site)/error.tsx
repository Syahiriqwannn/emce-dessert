'use client';

export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="section">
      <div className="container empty">
        <div className="empty-icon">🧁</div>
        <h3>Something went wrong</h3>
        <p>We couldn&apos;t load this page right now. Please try again in a moment.</p>
        <button className="btn btn-primary" type="button" onClick={() => reset()}>Try again</button>
      </div>
    </section>
  );
}
