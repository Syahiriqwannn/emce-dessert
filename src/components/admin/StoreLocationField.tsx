'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { COD_BASE, COD_EXTRA, COD_RADIUS_KM, DEFAULT_STORE, validLat, validLng, type LatLng } from '@/lib/delivery';

// Leaflet needs the browser, so the map itself loads only on the client
const StoreMap = dynamic(() => import('./StoreMap'), {
  ssr: false,
  loading: () => <div className="smap-box smap-loading" />,
});

/**
 * Store location for the COD fee, picked on a map (with the 15 km zone drawn).
 * The values live in hidden store_lat / store_lng inputs here, so they are always
 * submitted with the Settings form even before the map has loaded.
 * Empty = use the default location (same as before).
 */
export default function StoreLocationField({
  initialLat,
  initialLng,
  onChange,
}: {
  initialLat: string;
  initialLng: string;
  onChange?: () => void;
}) {
  const parse = (a: string, b: string): LatLng | null => {
    const lat = parseFloat(a);
    const lng = parseFloat(b);
    return a !== '' && b !== '' && validLat(lat) && validLng(lng) ? { lat, lng } : null;
  };
  const [pos, setPos] = useState<LatLng | null>(() => parse(initialLat, initialLng));
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [flyTo, setFlyTo] = useState(0); // bump to re-centre the map

  const shown = pos ?? DEFAULT_STORE;
  const move = (p: LatLng | null, recentre = false) => {
    setPos(p);
    setMsg('');
    if (recentre) setFlyTo((n) => n + 1);
    onChange?.();
  };

  const search = async () => {
    const q = query.trim();
    if (q.length < 3) return;
    setBusy(true);
    setMsg('');
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=my&q=${encodeURIComponent(q)}`,
        { headers: { 'Accept-Language': 'en,ms' } },
      );
      const d = (await r.json()) as { lat: string; lon: string }[];
      if (d[0]) move({ lat: Number(d[0].lat), lng: Number(d[0].lon) }, true);
      else setMsg('Place not found. Try a shorter search (e.g. the taman or town), then drag the pin.');
    } catch {
      setMsg('Search is not available right now. Drag the pin or click the map instead.');
    }
    setBusy(false);
  };

  const gps = () => {
    if (!navigator.geolocation) return setMsg('Location is not available on this device.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBusy(false);
        move({ lat: p.coords.latitude, lng: p.coords.longitude }, true);
      },
      () => {
        setBusy(false);
        setMsg('Could not get your location. Click the map instead.');
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  return (
    <div className="smap">
      <input type="hidden" name="store_lat" value={pos ? pos.lat.toFixed(6) : ''} />
      <input type="hidden" name="store_lng" value={pos ? pos.lng.toFixed(6) : ''} />

      <div className="smap-tools">
        <input
          type="text"
          value={query}
          placeholder="Search your shop address or taman…"
          aria-label="Search address"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault(); // don't submit the Settings form
              search();
            }
          }}
        />
        <button type="button" className="btn btn-soft btn-sm" onClick={search} disabled={busy}>Search</button>
        <button type="button" className="btn btn-outline btn-sm" onClick={gps} disabled={busy}>🎯 My location</button>
      </div>

      <StoreMap value={shown} flyTo={flyTo} onPick={(p) => move(p)} />

      <div className="smap-foot">
        <span className="smap-coords">
          {pos ? (
            <>📍 {pos.lat.toFixed(6)}, {pos.lng.toFixed(6)}</>
          ) : (
            <>📍 Using the default location ({DEFAULT_STORE.lat}, {DEFAULT_STORE.lng})</>
          )}
        </span>
        {pos && (
          <button type="button" className="cdc-link" onClick={() => move(null, true)}>Reset to default</button>
        )}
      </div>
      {msg && <p className="field-err">{msg}</p>}
      <p className="hint">
        Click the map or drag the 🏪 pin to your shop. The green circle is the {COD_RADIUS_KM} km zone: delivery inside it is
        RM{COD_BASE}, outside it RM{COD_BASE + COD_EXTRA}.
      </p>
    </div>
  );
}
