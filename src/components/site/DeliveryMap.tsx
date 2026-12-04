'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import type { Map as LMap, Marker } from 'leaflet';
import { haversineKm, routeKm, type LatLng } from '@/lib/delivery';
import { useT } from '@/components/LangProvider';

export interface Pin extends LatLng {
  km: number;
  road: boolean; // true = OSRM road distance, false = straight-line
  checking: boolean; // road distance still loading
}

interface Props {
  store: LatLng;
  value: Pin | null;
  onChange: (p: Pin) => void;
  address?: string; // typed delivery address: the pin moves there automatically
}

const pinIcon = (emoji: string, cls: string) =>
  `<div class="dm-pin ${cls}"><span>${emoji}</span></div>`;

type PlaceFn = (p: LatLng, fly?: boolean) => void;
type GeoState = 'idle' | 'searching' | 'found' | 'rough' | 'notfound';

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('aborted', 'AbortError')); });
  });

/**
 * Address -> map point with OpenStreetMap Nominatim (free, Malaysia only).
 * Full addresses with house numbers often aren't in the map, so if the whole
 * address isn't found we drop the first part and try again (e.g. "No 19, Jalan X,
 * Taman Y, 70400 Seremban" -> "Jalan X, Taman Y, ..." -> "Taman Y, ..."). Max 1 request/second.
 */
async function geocode(address: string, signal: AbortSignal): Promise<{ p: LatLng; exact: boolean } | null> {
  const parts = address.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
  const tries: string[] = [];
  for (let i = 0; i < parts.length && tries.length < 4; i++) {
    const q = parts.slice(i).join(', ');
    if (q.length >= 4) tries.push(q);
  }
  // Last resort: the postcode area
  const postcode = /\b\d{5}\b/.exec(address)?.[0];
  if (postcode) tries.push(`${postcode}, Malaysia`);
  for (let i = 0; i < tries.length; i++) {
    if (i > 0) await sleep(1100, signal);
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=my&q=${encodeURIComponent(tries[i])}`;
    const r = await fetch(url, { signal, headers: { 'Accept-Language': 'ms,en' } });
    if (!r.ok) return null;
    const d = (await r.json()) as { lat: string; lon: string }[];
    if (d[0]) {
      const p = { lat: Number(d[0].lat), lng: Number(d[0].lon) };
      if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) return { p, exact: i === 0 };
    }
  }
  return null;
}

/** Free OpenStreetMap map: pin follows the typed address, or tap / drag / use GPS. */
export default function DeliveryMap({ store, value, onChange, address = '' }: Props) {
  const { t } = useT();
  const c = t.cart;
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const abort = useRef<AbortController | null>(null);
  const setPinRef = useRef<(p: LatLng) => void>(() => {});
  const [locating, setLocating] = useState(false);
  const [gpsErr, setGpsErr] = useState('');
  const [geo, setGeo] = useState<GeoState>('idle');
  const placeRef = useRef<PlaceFn | null>(null); // set once Leaflet has loaded
  const pending = useRef<LatLng | null>(null); // address found before the map was ready
  const lastQuery = useRef('');

  /** Move the pin (and the view) to a point, then work out the distance + COD fee. */
  const pinAt = (p: LatLng) => {
    if (placeRef.current) placeRef.current(p, true);
    else pending.current = p;
    setPinRef.current(p);
  };

  // Typed address -> pin, 1.2 s after the customer stops typing
  useEffect(() => {
    const q = address.trim().replace(/\s+/g, ' ');
    if (q.length < 8 || q === lastQuery.current) return;
    const ac = new AbortController();
    const timer = setTimeout(async () => {
      setGeo('searching');
      try {
        const hit = await geocode(q, ac.signal);
        lastQuery.current = q;
        if (!hit) return setGeo('notfound');
        pinAt(hit.p);
        setGeo(hit.exact ? 'found' : 'rough');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setGeo('notfound');
      }
    }, 1200);
    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [address]);

  // Pin -> straight-line distance now, road distance when OSRM answers.
  // Kept in a ref (refreshed after each render) so map events always use the latest props.
  useEffect(() => {
    setPinRef.current = (p: LatLng) => {
      const km = Math.round(haversineKm(store, p) * 100) / 100;
      onChange({ ...p, km, road: false, checking: true });
      abort.current?.abort();
      const ac = new AbortController();
      abort.current = ac;
      routeKm(store, p, ac.signal)
        .then((r) => onChange({ ...p, km: r.km, road: r.road, checking: false }))
        .catch(() => {
          /* aborted by a newer pin */
        });
    };
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, { scrollWheelZoom: false }).setView(
        value ? [value.lat, value.lng] : [store.lat, store.lng],
        value ? 14 : 12,
      );
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(m);
      L.marker([store.lat, store.lng], {
        icon: L.divIcon({ html: pinIcon('🏪', 'store'), className: '', iconSize: [34, 34], iconAnchor: [17, 34] }),
        interactive: false,
      }).addTo(m);

      const place = (p: LatLng, fly = false) => {
        if (!marker.current) {
          marker.current = L.marker([p.lat, p.lng], {
            draggable: true,
            icon: L.divIcon({ html: pinIcon('📍', 'home'), className: '', iconSize: [34, 34], iconAnchor: [17, 34] }),
          }).addTo(m);
          marker.current.on('dragend', () => {
            const ll = marker.current!.getLatLng();
            setPinRef.current({ lat: ll.lat, lng: ll.lng });
          });
        } else marker.current.setLatLng([p.lat, p.lng]);
        if (fly) m.setView([p.lat, p.lng], Math.max(m.getZoom(), 15));
      };
      if (value) place(value);
      m.on('click', (e) => {
        place(e.latlng);
        setPinRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
        setGeo('idle');
      });
      placeRef.current = place;
      map.current = m;
      if (pending.current) {
        place(pending.current, true);
        pending.current = null;
      }
    })();
    return () => {
      cancelled = true;
      abort.current?.abort();
      map.current?.remove();
      map.current = null;
      marker.current = null;
      placeRef.current = null;
    };
    // the map is created once; later pins are handled imperatively
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const useGps = () => {
    setGpsErr('');
    if (!navigator.geolocation) {
      setGpsErr(c.gpsErr);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pinAt({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeo('idle');
      },
      () => {
        setLocating(false);
        setGpsErr(c.gpsErr);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  // What the map is waiting on right now (shown as an overlay), or '' when idle
  const busy = geo === 'searching' ? c.geoSearching : locating ? c.locating : value?.checking ? c.calcDistance : '';

  return (
    <div className="dmap">
      <div className="dmap-bar">
        <span className="hint">{c.pinHint}</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={useGps} disabled={locating}>
          {locating ? c.locating : `🎯 ${c.useMyLocation}`}
        </button>
      </div>
      <div className="dmap-wrap" aria-busy={!!busy}>
        <div ref={box} className="dmap-box" />
        {busy && (
          // Visual only (the status line below is announced); clicks still reach the map
          <div className="dmap-busy" aria-hidden="true">
            <span className="dmap-spinner" />
            {busy}
          </div>
        )}
      </div>
      {geo !== 'idle' && (
        <span className={`dmap-geo is-${geo}`} role="status" aria-live="polite">
          {geo === 'searching' && <span className="dmap-spinner sm" aria-hidden="true" />}
          {geo === 'searching' ? c.geoSearching : geo === 'found' ? c.geoFound : geo === 'rough' ? c.geoRough : c.geoNotFound}
        </span>
      )}
      {gpsErr && <span className="field-err">{gpsErr}</span>}
    </div>
  );
}
