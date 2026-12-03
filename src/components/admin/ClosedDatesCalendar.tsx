'use client';
import { useMemo, useRef, useState } from 'react';
import { addDays, parseYmd, todayMY, weekdayOf } from '@/lib/booking';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const nice = (v: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${v}T00:00:00Z`),
  );

/**
 * Closed dates picker for Admin > Settings: click a day to close / reopen it,
 * Shift-click to do a whole range. Saved through a hidden "closed_dates" input
 * (yyyy-mm-dd, comma separated), the same format as before.
 */
export default function ClosedDatesCalendar({
  name,
  initial,
  weekly,
  onChange,
}: {
  name: string;
  initial: string;
  weekly: number[]; // weekly closed days (0 = Sunday), shown for reference
  onChange?: () => void;
}) {
  const today = useMemo(() => todayMY(), []);
  const [dates, setDates] = useState<string[]>(() =>
    [...new Set(initial.split(/[,\n]/).map((x) => parseYmd(x)).filter((x): x is string => !!x))].sort(),
  );
  const [view, setView] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const last = useRef<string | null>(null);

  const set = new Set(dates);
  const update = (next: Set<string>) => {
    setDates([...next].sort());
    onChange?.();
  };

  const click = (d: string, shift: boolean) => {
    const next = new Set(set);
    const close = !next.has(d);
    if (shift && last.current && last.current !== d) {
      // range: give every day between the last click and this one the same state
      const [from, to] = [last.current, d].sort();
      for (let a = from; a <= to; a = addDays(a, 1)) {
        if (a < today) continue;
        if (close) next.add(a);
        else next.delete(a);
      }
    } else if (close) next.add(d);
    else next.delete(d);
    last.current = d;
    update(next);
  };

  const move = (n: number) =>
    setView(({ y, m }) => {
      const t = m + n;
      return { y: y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
    });

  // Days of the shown month, padded so the 1st lands under its weekday
  const first = ymd(view.y, view.m, 1);
  const daysIn = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(weekdayOf(first)).fill(null)];
  for (let d = 1; d <= daysIn; d++) cells.push(ymd(view.y, view.m, d));
  const isThisMonth = first.slice(0, 7) === today.slice(0, 7);

  const upcoming = dates.filter((d) => d >= today);
  const past = dates.filter((d) => d < today);

  return (
    <div className="cdc">
      <input type="hidden" name={name} value={dates.join(', ')} />

      <div className="cdc-cal">
        <div className="cdc-head">
          <button type="button" className="cdc-nav" onClick={() => move(-1)} disabled={isThisMonth} aria-label="Previous month">‹</button>
          <strong aria-live="polite">{MONTHS[view.m]} {view.y}</strong>
          <button type="button" className="cdc-nav" onClick={() => move(1)} aria-label="Next month">›</button>
        </div>
        <div className="cdc-grid" role="grid" aria-label="Closed dates">
          {DOW.map((d, i) => (
            <span key={d} className={`cdc-dow${weekly.includes(i) ? ' is-weekly' : ''}`}>{d}</span>
          ))}
          {cells.map((d, i) => {
            if (!d) return <span key={`e${i}`} />;
            const pastDay = d < today;
            const weeklyOff = weekly.includes(weekdayOf(d));
            const closed = set.has(d);
            const cls = ['cdc-day', pastDay && 'is-past', d === today && 'is-today', weeklyOff && 'is-weekly', closed && 'is-closed']
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={d}
                type="button"
                className={cls}
                disabled={pastDay}
                aria-pressed={closed}
                aria-label={`${nice(d)}${closed ? ', closed' : weeklyOff ? ', closed every week' : ''}`}
                title={closed ? 'Closed (click to reopen)' : weeklyOff ? 'Closed every week' : 'Click to close this day'}
                onClick={(e) => click(d, e.shiftKey)}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
        <div className="cdc-legend">
          <span><i className="cdc-key is-closed" /> Closed date</span>
          {weekly.length > 0 && <span><i className="cdc-key is-weekly" /> Closed every week</span>}
          <span><i className="cdc-key is-today" /> Today</span>
        </div>
      </div>

      <div className="cdc-list">
        <div className="cdc-list-head">
          <strong>Closed dates ({upcoming.length})</strong>
          {upcoming.length > 0 && (
            <button type="button" className="cdc-link" onClick={() => update(new Set(past))}>Clear all</button>
          )}
        </div>
        {upcoming.length === 0 ? (
          <p className="hint">No closed dates yet. Click days on the calendar to close them.</p>
        ) : (
          <ul className="cdc-chips">
            {upcoming.map((d) => (
              <li key={d}>
                <span>{nice(d)}</span>
                <button type="button" aria-label={`Reopen ${nice(d)}`} onClick={() => { const n = new Set(set); n.delete(d); update(n); }}>✕</button>
              </li>
            ))}
          </ul>
        )}
        {past.length > 0 && (
          <button type="button" className="cdc-link" onClick={() => update(new Set(upcoming))}>
            Remove {past.length} past date{past.length === 1 ? '' : 's'}
          </button>
        )}
      </div>
    </div>
  );
}
