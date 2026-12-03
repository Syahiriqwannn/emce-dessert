'use client';
import { useActionState, useEffect, useState } from 'react';
import { saveSettingsAction, type SettingsFormState } from '@/app/(admin)/admin/actions';
import { SETTINGS_FIELDS } from '@/app/(admin)/admin/settings-fields';
import StoreLocationField from './StoreLocationField';
import { WEEKDAYS } from '@/lib/booking';
import ClosedDatesCalendar from './ClosedDatesCalendar';

const SECTION_ICONS: Record<string, string> = {
  brand: '🏪',
  contact: '📍',
  operations: '🛵',
  dates: '📅',
  security: '🔒',
  backup: '💾',
};

/** CSV downloads (see app/(admin)/admin/export/[kind]/route.ts). */
const BACKUPS = [
  { kind: 'orders', icon: '🧾', title: 'Orders', text: 'Every order with customer, delivery, totals and items' },
  { kind: 'order-items', icon: '📋', title: 'Order items', text: 'One row per item ordered (for sales analysis)' },
  { kind: 'products', icon: '🍰', title: 'Products', text: 'Prices, variations, add-ons, availability' },
  { kind: 'settings', icon: '⚙️', title: 'Settings', text: 'Business info, order dates, shop location' },
];

/** Website settings (business info, WhatsApp number, delivery, hours). */
export default function SettingsForm({ initial, saved = false }: { initial: Record<string, string>; saved?: boolean }) {
  const [state, formAction, pending] = useActionState<SettingsFormState, FormData>(saveSettingsAction, {
    errors: [],
    seq: 0,
  });
  const vals = state.values ?? initial;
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
  const sections = [
    {
      id: 'brand',
      kicker: 'Storefront',
      title: 'Store & Brand Identity',
      description: 'Set the name and message customers see across your storefront.',
      fields: ['business_name', 'tagline', 'business_description'],
    },
    {
      id: 'contact',
      kicker: 'Contact',
      title: 'Contact & Location',
      description: 'Keep your customer contact details current and easy to find.',
      fields: ['whatsapp_number', 'business_location', 'store_location'], // store_location = store_lat + store_lng on a map
    },
    {
      id: 'operations',
      kicker: 'Operations',
      title: 'Orders & Delivery',
      description: 'Explain delivery coverage and when customers can collect orders. The delivery fee is automatic (from the shop pin above).',
      fields: ['delivery_areas', 'delivery_time', 'opening_hours'],
    },
    {
      id: 'dates',
      kicker: 'Order dates',
      title: 'When Customers Can Order',
      description: 'Control which dates customers can pick in the cart. Checked again when the order is saved.',
      fields: ['order_lead_days', 'max_orders_per_day', 'closed_weekdays', 'closed_dates'],
    },
  ];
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
        className="settings-layout"
        key={state.seq}
        onInput={markDirty}
        onSubmit={() => setDirty(false)}
      >
        {sections.map((section) => (
          <section className="card settings-card" data-tone={section.id} key={section.id} aria-labelledby={`settings-${section.id}`}>
            <header className="settings-card-head">
              <span className="settings-icon" aria-hidden="true">{SECTION_ICONS[section.id]}</span>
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
                      <input
                        id={`setting-${f.key}`}
                        type="text"
                        name={f.key}
                        defaultValue={vals[f.key] ?? ''}
                      />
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
        ))}
        <section className="card settings-card settings-security" data-tone="security" aria-labelledby="settings-security-title">
          <header className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">{SECTION_ICONS.security}</span>
            <div>
              <span className="settings-kicker">Security</span>
              <h2 id="settings-security-title">Admin Security</h2>
              <p>Update your administrator password to keep your account secure.</p>
            </div>
          </header>
          <div className="settings-security-action">
            <span className="settings-security-icon" aria-hidden="true">🔑</span>
            <div><strong>Password</strong><p className="hint">Change the password used to sign in to the admin panel.</p></div>
            <a className="btn btn-outline btn-sm" href="/admin/reset-password">Change Password</a>
          </div>
        </section>
        <section className="card settings-card settings-backup" data-tone="backup" aria-labelledby="settings-backup-title">
          <header className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">{SECTION_ICONS.backup}</span>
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
