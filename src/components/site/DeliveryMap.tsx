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
}

const pinIcon = (emoji: string, cls: string) =>
  `<div class="dm-pin ${cls}"><span>${emoji}</span></div>`;

/** Free OpenStreetMap map: tap / drag to pin the delivery spot, or use GPS. */
export default function DeliveryMap({ store, value, onChange }: Props) {
  const { t } = useT();
  const c = t.cart;
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const abort = useRef<AbortController | null>(null);
  const setPinRef = useRef<(p: LatLng) => void>(() => {});
  const [locating, setLocating] = useState(false);
  const [gpsErr, setGpsErr] = useState('');

  // Pin -> straight-line distance now, road distance when OSRM answers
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
      });
      (m as LMap & { _place?: typeof place })._place = place;
      map.current = m;
    })();
    return () => {
      cancelled = true;
      abort.current?.abort();
      map.current?.remove();
      map.current = null;
      marker.current = null;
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
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        (map.current as (LMap & { _place?: (p: LatLng, fly?: boolean) => void }) | null)?._place?.(p, true);
        setPinRef.current(p);
      },
      () => {
        setLocating(false);
        setGpsErr(c.gpsErr);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  return (
    <div className="dmap">
      <div className="dmap-bar">
        <span className="hint">{c.pinHint}</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={useGps} disabled={locating}>
          {locating ? c.locating : `🎯 ${c.useMyLocation}`}
        </button>
      </div>
      <div ref={box} className="dmap-box" />
      {gpsErr && <span className="field-err">{gpsErr}</span>}
    </div>
  );
}
