'use client';
import { useState } from 'react';
import { addDays, dateProblem, weekdayOf, type BookingRules } from '@/lib/booking';
import { useT } from '@/components/LangProvider';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const DOW = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ms: ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'],
};
const MAX_MONTHS_AHEAD = 6;

interface Props {
  id?: string;
  value: string; // yyyy-mm-dd or ''
  onChange: (v: string) => void;
  rules: BookingRules;
  today: string;
  full: string[];
  minDate: string; // first bookable day
}

/**
 * Cart date picker: a small calendar that shows which days can't be booked
 * (closed / holiday, fully booked, too soon) using the same rules as Settings + the database.
 */
export default function OrderDatePicker({ id, value, onChange, rules, today, full, minDate }: Props) {
  const { t, lang } = useT();
  const c = t.cart;
  const locale = lang === 'en' ? 'en-GB' : 'ms-MY';
  const [open, setOpen] = useState(false);
  const start = value || minDate;
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });

  const monthName = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(view.y, view.m, 1)),
  );
  const longDate = (v: string) =>
    new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${v}T00:00:00Z`),
    );

  const firstMonth = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 };
  const idx = (v: { y: number; m: number }) => v.y * 12 + v.m;
  const canPrev = idx(view) > idx(firstMonth);
  const canNext = idx(view) < idx(firstMonth) + MAX_MONTHS_AHEAD;
  const move = (n: number) =>
    setView(({ y, m }) => {
      const k = y * 12 + m + n;
      return { y: Math.floor(k / 12), m: k % 12 };
    });

  const first = ymd(view.y, view.m, 1);
  const daysIn = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(weekdayOf(first)).fill(null)];
  for (let d = 1; d <= daysIn; d++) cells.push(ymd(view.y, view.m, d));
  const lastDay = addDays(today, 31 * (MAX_MONTHS_AHEAD + 1));

  return (
    <div className="odp">
      <button
        id={id}
        type="button"
        className={`odp-field${value ? '' : ' is-empty'}${open ? ' is-open' : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden>📅</span>
        <span className="odp-value">{value ? longDate(value) : c.chooseDate}</span>
        <span className="odp-chev" aria-hidden>▾</span>
      </button>

      {open && (
        <div className="odp-cal">
          <div className="odp-head">
            <button type="button" className="odp-nav" onClick={() => move(-1)} disabled={!canPrev} aria-label={c.prevMonth}>‹</button>
            <strong aria-live="polite">{monthName}</strong>
            <button type="button" className="odp-nav" onClick={() => move(1)} disabled={!canNext} aria-label={c.nextMonth}>›</button>
          </div>
          <div className="odp-grid">
            {DOW[lang === 'en' ? 'en' : 'ms'].map((d, i) => (
              <span key={d} className={`odp-dow${rules.closedWeekdays.includes(i) ? ' is-closed' : ''}`}>{d}</span>
            ))}
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const problem = d > lastDay ? 'early' : dateProblem(d, rules, today, full);
              const why = problem === 'closed' ? 'closed' : problem === 'full' ? 'full' : problem ? 'past' : '';
              const label = why === 'closed' ? c.dayClosed : why === 'full' ? c.dayFull : why === 'past' ? c.dayUnavailable : '';
              return (
                <button
                  key={d}
                  type="button"
                  className={`odp-day${why ? ` is-${why}` : ' is-free'}${d === value ? ' is-selected' : ''}${d === today ? ' is-today' : ''}`}
                  disabled={!!why}
                  aria-pressed={d === value}
                  aria-label={`${longDate(d)}${label ? ` (${label})` : ''}`}
                  title={label || undefined}
                  onClick={() => {
                    onChange(d);
                    setOpen(false);
                  }}
                >
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
          <div className="odp-legend">
            <span><i className="odp-key is-free" /> {c.dayAvailable}</span>
            <span><i className="odp-key is-closed" /> {c.dayClosed}</span>
            {rules.maxPerDay > 0 && <span><i className="odp-key is-full" /> {c.dayFull}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
