import 'server-only';
import { addDays, bookingRules, todayMY, type BookingInfo, type BookingRules } from './booking';
import { createPublicClient } from './supabase/public';
import type { Settings } from './types';


/** Days (next ~4 months) that are fully booked. Empty if there's no limit or migration 006 isn't run yet. */
export async function fullDates(rules: BookingRules, today: string): Promise<string[]> {
  if (rules.maxPerDay <= 0) return [];
  const { data, error } = await createPublicClient().rpc('full_order_dates', {
    p_from: today,
    p_to: addDays(today, 120),
  });
  if (error || !Array.isArray(data)) return [];
  return data.map((d) => String(d).slice(0, 10));
}

export async function bookingInfo(s: Settings): Promise<BookingInfo> {
  const rules = bookingRules(s);
  const today = todayMY();
  return { rules, today, full: await fullDates(rules, today) };
}
