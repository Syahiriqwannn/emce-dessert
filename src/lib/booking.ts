/**
 * Order date rules (Admin > Settings > Order dates), shared by the cart, the API and the admin.
 * The database (create_order, migration 006) applies the same rules again, so they can't be skipped.
 *
 *   order_lead_days     book at least N days ahead (0 = same day allowed)
 *   closed_weekdays     "0,6" = closed on Sunday + Saturday (0 = Sunday ... 6 = Saturday)
 *   closed_dates        "2026-12-25, 2027-01-01" = holidays / days off
 *   max_orders_per_day  0 or empty = no limit (cancelled orders don't count)
 */
import type { Settings } from './types';

export interface BookingRules {
  leadDays: number;
  closedWeekdays: number[];
  closedDates: string[];
  maxPerDay: number;
}

export type DateProblem = 'missing' | 'early' | 'closed' | 'full';

export const WEEKDAYS = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ms: ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'],
} as const;

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** "25/12/2026" or "2026-12-25" -> "2026-12-25" (null if not a real date). */
export function parseYmd(v: string): string | null {
  const s = v.trim();
  let y: number, m: number, d: number;
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (YMD.test(s)) [y, m, d] = s.split('-').map(Number);
  else if (dmy) [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

const int = (v: string | undefined, max: number) => {
  const n = parseInt((v ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
};

export function bookingRules(s: Settings): BookingRules {
  return {
    leadDays: int(s.order_lead_days, 365),
    closedWeekdays: [...new Set((s.closed_weekdays ?? '').split(',').map((x) => x.trim()).filter((x) => /^[0-6]$/.test(x)).map(Number))].sort(),
    closedDates: [...new Set((s.closed_dates ?? '').split(/[,\n]/).map(parseYmd).filter((x): x is string => !!x))].sort(),
    maxPerDay: int(s.max_orders_per_day, 9999),
  };
}

/** Today's date (yyyy-mm-dd) in Malaysia, whatever the server/browser time zone. */
export function todayMY(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(now);
}

export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export const weekdayOf = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/** Why this date can't be booked (null = OK). `full` = dates already at the daily limit. */
export function dateProblem(date: string, r: BookingRules, today: string, full: string[] = []): DateProblem | null {
  if (!YMD.test(date) || !parseYmd(date)) return 'missing';
  if (date < addDays(today, r.leadDays)) return 'early';
  if (r.closedWeekdays.includes(weekdayOf(date)) || r.closedDates.includes(date)) return 'closed';
  if (r.maxPerDay > 0 && full.includes(date)) return 'full';
  return null;
}

/** First bookable date (skips closed / full days; gives up after a year). */
export function earliestDate(r: BookingRules, today: string, full: string[] = []): string {
  let d = addDays(today, r.leadDays);
  for (let i = 0; i < 366 && dateProblem(d, r, today, full); i++) d = addDays(d, 1);
  return d;
}

/** Closed or full days in the next `days` days (for the hint under the date box). */
export function blockedSoon(r: BookingRules, today: string, full: string[] = [], days = 45): { date: string; why: 'closed' | 'full' }[] {
  const out: { date: string; why: 'closed' | 'full' }[] = [];
  const from = addDays(today, r.leadDays);
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    if (r.closedDates.includes(d)) out.push({ date: d, why: 'closed' });
    else if (r.maxPerDay > 0 && full.includes(d)) out.push({ date: d, why: 'full' });
  }
  return out;
}

/** What the cart needs to know about dates (built on the server, see booking-server.ts). */
export interface BookingInfo {
  rules: BookingRules;
  today: string;
  full: string[]; // days that already reached max_orders_per_day
}
