/** Shown inside the admin shell (sidebar + top bar stay put) while the next admin page loads. */
export default function AdminLoading() {
  return (
    <div className="sk-page" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="stats">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="sk sk-stat" />
        ))}
      </div>
      <div className="card">
        <div className="sk sk-title" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="sk sk-row" />
        ))}
      </div>
    </div>
  );
}
