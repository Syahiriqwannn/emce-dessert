/**
 * Delivery distance + COD fee rules (shared by cart, API and admin).
 *   distance <= 15 km  -> RM5
 *   distance  > 15 km  -> RM10 (RM5 + RM5 extra)
 * The database (create_order) applies the same rule again, so the browser can't change the fee.
 */
import type { Settings } from './types';

export const COD_RADIUS_KM = 15;
export const COD_BASE = 5;
export const COD_EXTRA = 5;

/** Fallback store origin (Tongkang Pechah, Batu Pahat) if Settings has no valid coordinates. */
export const DEFAULT_STORE = { lat: 1.9, lng: 102.96 };

export interface LatLng {
  lat: number;
  lng: number;
}

export const validLat = (n: number) => Number.isFinite(n) && n >= -90 && n <= 90;
export const validLng = (n: number) => Number.isFinite(n) && n >= -180 && n <= 180;

/** Store coordinates from Settings (store_lat / store_lng), or the default. */
export function storeOrigin(s: Settings): LatLng {
  const lat = parseFloat(s.store_lat ?? '');
  const lng = parseFloat(s.store_lng ?? '');
  return validLat(lat) && validLng(lng) ? { lat, lng } : DEFAULT_STORE;
}

/** Straight-line distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function codFee(km: number): number {
  return km <= COD_RADIUS_KM ? COD_BASE : COD_BASE + COD_EXTRA;
}

/** Road distance from the free OSRM demo server; falls back to straight-line distance. */
export async function routeKm(from: LatLng, to: LatLng, signal?: AbortSignal): Promise<{ km: number; road: boolean }> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
    const r = await fetch(url, { signal });
    if (r.ok) {
      const d = await r.json();
      const m = d?.routes?.[0]?.distance;
      if (typeof m === 'number' && m >= 0) return { km: Math.round(m / 10) / 100, road: true };
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
  }
  return { km: Math.round(haversineKm(from, to) * 100) / 100, road: false };
}
