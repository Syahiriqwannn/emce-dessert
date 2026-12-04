'use client';
import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { saveSettingsAction, type SettingsFormState } from '@/app/(admin)/admin/actions';
import { SETTINGS_FIELDS, SETTINGS_SECTIONS, type SettingsSectionId } from '@/app/(admin)/admin/settings-fields';
import StoreLocationField from './StoreLocationField';
import { WEEKDAYS } from '@/lib/booking';
import ClosedDatesCalendar from './ClosedDatesCalendar';

/** Simple line icons for the settings menu. */
const ICON_PATHS: Record<string, React.ReactNode> = {
  brand: <><path d="M3 9l1.5-5h15L21 9" /><path d="M4 9v11h16V9" /><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /><path d="M10 20v-5h4v5" /></>,
  contact: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  operations: <><path d="M3 6h11v10H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
  dates: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  security: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  backup: <><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M4 17v3h16v-3" /></>,
};

export function SettingsIcon({ id }: { id: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON_PATHS[id]}
    </svg>
  );
}

/** Settings home: one row per group (icon, title, subtitle, chevron). */
export function SettingsMenu() {
  const rows = [
    ...SETTINGS_SECTIONS.filter((s) => s.id !== 'dates').map((s) => ({
      id: s.id as string,
      href: `/admin/settings?section=${s.id}`,
      title: s.title,
      text: s.description,
      plain: false,
    })),
    { id: 'security', href: '/admin/reset-password', title: 'Change Password', text: 'Update the password used to sign in to the admin panel.', plain: true },
    { id: 'backup', href: '/admin/settings?section=backup', title: 'Data Backup', text: 'Download your orders, products and settings as CSV files.', plain: false },
  ];
  return (
    <nav className="card set-menu" aria-label="Settings">
      {rows.map((r) => {
        const inner = (
          <>
            <span className="set-menu-ico"><SettingsIcon id={r.id} /></span>
            <span className="set-menu-text">
              <strong>{r.title}</strong>
              <small>{r.text}</small>
            </span>
            <span className="set-menu-chev" aria-hidden="true">›</span>
          </>
        );
        // reset-password is outside the admin shell, so use a plain link there
        return r.plain ? (
          <a key={r.id} className="set-menu-row" href={r.href}>{inner}</a>
        ) : (
          <Link key={r.id} className="set-menu-row" href={r.href}>{inner}</Link>
        );
      })}
    </nav>
  );
}

/** "← All settings" link shown above a settings sub-view. */
export function SettingsBack() {
  return <Link className="set-back" href="/admin/settings">← All settings</Link>;
}

/** CSV downloads (see app/(admin)/admin/export/[kind]/route.ts). */
const BACKUPS = [
  { kind: 'orders', icon: '🧾', title: 'Orders', text: 'Every order with customer, delivery, totals and items' },
  { kind: 'order-items', icon: '📋', title: 'Order items', text: 'One row per item ordered (for sales analysis)' },
  { kind: 'products', icon: '🍰', title: 'Products', text: 'Prices, variations, add-ons, availability' },
  { kind: 'settings', icon: '⚙️', title: 'Settings', text: 'Business info, order dates, shop location' },
];

export function BackupPanel() {
  return (
    <section className="card settings-card settings-backup" data-tone="backup" aria-labelledby="settings-backup-title">
      <header className="settings-card-head">
        <div>
          <span className="settings-kicker">Backup</span>
          <h2 id="settings-backup-title">Data Backup</h2>
          <p>Download your data as CSV files (open in Excel or Google Sheets). Keep a copy somewhere safe, e.g. once a week.</p>
        </div>
      </header>
      <div className="backup-grid">
        {BACKUPS.map((b) => (
          <a key={b.kind} className="backup-item" href={`/admin/export/${b.kind}`} download>
            <span className="backup-ico" aria-hidden="true">{b.icon}</span>
            <span className="backup-text">
              <strong>{b.title}</strong>
              <small>{b.text}</small>
            </span>
            <span className="backup-dl" aria-hidden="true">⬇</span>
          </a>
        ))}
      </div>
    </section>
  );
}

/** One settings group as its own form; saves only that group's fields. */
export default function SettingsForm({
  initial,
  section: sectionId,
  back,
  saved = false,
}: {
  initial: Record<string, string>;
  section: SettingsSectionId;
  back: string; // page to return to after saving
  saved?: boolean;
}) {
  const section = SETTINGS_SECTIONS.find((s) => s.id === sectionId)!;
  // store_location on the map is saved as store_lat + store_lng
  const keys = section.fields.flatMap((k) => (k === 'store_location' ? ['store_lat', 'store_lng'] : [k]));
  const [state, formAction, pending] = useActionState<SettingsFormState, FormData>(saveSettingsAction, {
    errors: [],
    seq: 0,
  });
  const vals = { ...initial, ...state.values };
  const [dirty, setDirty] = useState(false);
  const [justSaved, setJustSaved] = useState(saved);
  // Fade the "Saved" badge after a few seconds
  useEffect(() => {
    if (!justSaved) return;
    const t = setTimeout(() => setJustSaved(false), 4000);
    return () => clearTimeout(t);
  }, [justSaved]);
  // Warn before leaving with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const hasErrors = state.errors.length > 0;
  const status = pending
    ? { cls: 'is-pending', text: 'Saving your changes…' }
    : hasErrors
      ? { cls: 'is-error', text: 'Not saved. Please fix the errors above.' }
      : dirty
        ? { cls: 'is-dirty', text: 'You have unsaved changes.' }
        : justSaved
          ? { cls: 'is-saved', text: '✓ All changes saved to your live storefront.' }
          : { cls: '', text: 'Changes are saved to your live storefront.' };
  const closedDays = (vals.closed_weekdays ?? '').split(',');
  // Weekly closed days, kept live so the closed-dates calendar can show them (reset after each save attempt)
  const savedWeekly = closedDays.filter((x) => /^[0-6]$/.test(x)).map(Number);
  const [weeklyState, setWeekly] = useState({ seq: state.seq, days: savedWeekly });
  const weekly = weeklyState.seq === state.seq ? weeklyState.days : savedWeekly;
  const toggleWeekly = (d: number, on: boolean) =>
    setWeekly({ seq: state.seq, days: on ? [...new Set([...weekly, d])] : weekly.filter((x) => x !== d) });
  const markDirty = () => {
    setDirty(true);
    setJustSaved(false);
  };

  return (
    <>
      {state.errors.length > 0 && (
        <div className="alert alert-error" role="alert" aria-live="polite">
          <ul>{[...new Set(state.errors)].map((er) => <li key={er}>{er}</li>)}</ul>
        </div>
      )}
      <form
        action={formAction}
        className="settings-layout settings-single"
        key={state.seq}
        onInput={markDirty}
        onSubmit={() => setDirty(false)}
      >
        <input type="hidden" name="_keys" value={keys.join(',')} />
        <input type="hidden" name="_back" value={back} />
        <section className="card settings-card" data-tone={section.id} aria-labelledby={`settings-${section.id}`}>
          <header className="settings-card-head">
            <div>
              <span className="settings-kicker">{section.kicker}</span>
              <h2 id={`settings-${section.id}`}>{section.title}</h2>
              <p>{section.description}</p>
            </div>
          </header>
          <div className="settings-fields">
            {section.fields.map((key) => {
              if (key === 'store_location') {
                return (
                  <div key={key} className="settings-field settings-field-wide">
                    <span className="settings-flabel">Shop location (for the delivery distance)</span>
                    <StoreLocationField initialLat={vals.store_lat ?? ''} initialLng={vals.store_lng ?? ''} onChange={markDirty} />
                  </div>
                );
              }
              const f = SETTINGS_FIELDS.find((field) => field.key === key)!;
              return (
                <div key={f.key} className={`settings-field${f.type === 'textarea' || f.type === 'weekdays' ? ' settings-field-wide' : ''}`}>
                  {f.type === 'weekdays' ? (
                    <fieldset className="weekday-picks">
                      <legend>{f.label}</legend>
                      {WEEKDAYS.en.map((day, i) => (
                        <label key={day} className="weekday-pick">
                          <input
                            type="checkbox"
                            name="closed_weekdays"
                            value={i}
                            defaultChecked={closedDays.includes(String(i))}
                            onChange={(e) => toggleWeekly(i, e.target.checked)}
                          />
                          <span>{day.slice(0, 3)}</span>
                        </label>
                      ))}
                    </fieldset>
                  ) : f.key === 'closed_dates' ? (
                    <span className="settings-flabel">{f.label}</span>
                  ) : (
                    <label htmlFor={`setting-${f.key}`}>{f.label}</label>
                  )}
                  {f.type === 'weekdays' ? null : f.key === 'closed_dates' ? (
                    <ClosedDatesCalendar name={f.key} initial={vals[f.key] ?? ''} weekly={weekly} onChange={markDirty} />
                  ) : f.type === 'number' ? (
                    <input
                      id={`setting-${f.key}`}
                      type="number"
                      name={f.key}
                      min={0}
                      max={f.key === 'order_lead_days' ? 60 : 999}
                      step={1}
                      inputMode="numeric"
                      defaultValue={vals[f.key] || '0'}
                    />
                  ) : f.type === 'textarea' ? (
                    <textarea id={`setting-${f.key}`} name={f.key} rows={3} defaultValue={vals[f.key] ?? ''} />
                  ) : (
                    <input id={`setting-${f.key}`} type="text" name={f.key} defaultValue={vals[f.key] ?? ''} />
                  )}
                  {f.key === 'whatsapp_number' && (
                    <p className="hint">Use country code and number without “+” or spaces, for example 60123456789.</p>
                  )}
                  {f.key === 'delivery_areas' && <p className="hint">Separate each service area with a comma.</p>}
                  {f.key === 'order_lead_days' && (
                    <p className="hint">0 = same-day orders allowed. 1 = earliest is tomorrow. 2 = the day after tomorrow.</p>
                  )}
                  {f.key === 'max_orders_per_day' && (
                    <p className="hint">0 = no limit. Counts orders by the date the customer picked (cancelled orders don&apos;t count).</p>
                  )}
                  {f.key === 'closed_weekdays' && <p className="hint">Tick your weekly rest days. Customers can&apos;t pick these.</p>}
                  {f.key === 'closed_dates' && (
                    <p className="hint">Click a day to close it, click again to reopen. Shift-click a second day to close a whole range (e.g. a holiday week).</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        <div className={`settings-savebar ${status.cls}`}>
          <p className="settings-status" role="status" aria-live="polite">{status.text}</p>
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? <><span className="settings-spinner" aria-hidden="true" /> Saving…</> : 'Save Settings'}
          </button>
        </div>
      </form>
    </>
  );
}
