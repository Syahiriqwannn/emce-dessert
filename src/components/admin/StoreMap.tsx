'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { Circle, Map as LMap, Marker } from 'leaflet';
import { COD_RADIUS_KM, type LatLng } from '@/lib/delivery';

/** Leaflet map with a draggable shop pin and the COD radius drawn around it. */
export default function StoreMap({ value, flyTo, onPick }: { value: LatLng; flyTo: number; onPick: (p: LatLng) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const circle = useRef<Circle | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  // Create the map once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, { scrollWheelZoom: false }).setView([value.lat, value.lng], 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(m);
      circle.current = L.circle([value.lat, value.lng], {
        radius: COD_RADIUS_KM * 1000,
        color: '#2e6b4a',
        weight: 2,
        fillColor: '#2e6b4a',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(m);
      marker.current = L.marker([value.lat, value.lng], {
        draggable: true,
        icon: L.divIcon({ html: '<div class="smap-pin">🏪</div>', className: '', iconSize: [38, 38], iconAnchor: [19, 38] }),
      }).addTo(m);
      marker.current.on('drag', () => circle.current?.setLatLng(marker.current!.getLatLng()));
      marker.current.on('dragend', () => {
        const ll = marker.current!.getLatLng();
        pick.current({ lat: ll.lat, lng: ll.lng });
      });
      m.on('click', (e) => pick.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
      map.current = m;
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
      circle.current = null;
    };
    // the map is created once; later moves are handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the pin + circle on the current value
  useEffect(() => {
    marker.current?.setLatLng([value.lat, value.lng]);
    circle.current?.setLatLng([value.lat, value.lng]);
  }, [value.lat, value.lng]);

  // Re-centre after a search / GPS / reset
  useEffect(() => {
    if (flyTo && map.current) map.current.setView([value.lat, value.lng], 13);
    // only when flyTo changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTo]);

  return <div ref={box} className="smap-box" />;
}
