/** Placeholder for the Settings menu ("menu") or one settings group ("form") while it loads. */
export default function SettingsSkeleton({ kind }: { kind: 'menu' | 'form' }) {
  return (
    <div className="set-sub" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading settings…</span>
      {kind === 'menu' ? (
        <div className="card set-menu">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="set-menu-row sk-menu-row">
              <span className="sk sk-ico" />
              <span className="set-menu-text">
                <span className="sk sk-line" style={{ width: '32%' }} />
                <span className="sk sk-line sm" style={{ width: '55%' }} />
              </span>
            </div>
          ))}
        </div>
      ) : (
        <>
          <span className="sk sk-line" style={{ width: 110, marginBottom: '.9rem' }} />
          <div className="card">
            <span className="sk sk-line sm" style={{ width: 90 }} />
            <span className="sk sk-title" style={{ marginTop: '.5rem' }} />
            <span className="sk sk-line sm" style={{ width: '48%', marginBottom: '1.4rem' }} />
            <div className="sk-fields">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="sk sk-row" />
              ))}
            </div>
          </div>
          <span className="sk sk-savebar" />
        </>
      )}
    </div>
  );
}
