'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { codFee, COD_RADIUS_KM, type LatLng } from '@/lib/delivery';
import type { Pin } from './DeliveryMap';
import { useEffect, useMemo, useState } from 'react';
import { loadCart, saveCart, type CartLine } from '@/lib/cart';
import { money } from '@/lib/format';
import type { CartProduct } from '@/lib/types';
import { useT } from '@/components/LangProvider';

type Opt = { id: number; name: string; price: number };

interface Line {
  idx: number;
  it: CartLine;
  p?: CartProduct;
  v?: Opt | null;
  extras: Opt[];
  unit?: number | null;
  bad?: string;
}

interface Props {
  wa: string;
  areas: string[];
  store: LatLng; // store origin for the delivery distance
}

// Leaflet needs the browser, so the map loads only on the client
const DeliveryMap = dynamic(() => import('./DeliveryMap'), {
  ssr: false,
  loading: () => <div className="dmap-box dmap-loading" />,
});

const NAME_KEY = 'emce_customer_name';

/** yyyy-mm-dd for today (local time), used as the earliest date. */
const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** 2026-01-12 -> 12/01/2026 */
const fmtDate = (v: string) => v.split('-').reverse().join('/');
/** 15:30 -> 3:30 PM */
const fmtTime = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  if (Number.isNaN(h)) return v;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Cart page: review items, fill in order details, then send the order through WhatsApp. */
export default function CartApp({ wa, areas, store }: Props) {
  const { t, lang } = useT();
  const c = t.cart;
  const [sending, setSending] = useState(false);
  const [cart, setCart] = useState<CartLine[] | null>(null);
  const [info, setInfo] = useState<Record<number, CartProduct>>({});
  const [sel, setSel] = useState<number[]>([]); // selected line indexes (multi-select)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  // Order details
  const [name, setName] = useState('');
  const [method, setMethod] = useState<'pickup' | 'delivery'>('pickup');
  const [area, setArea] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState<Pin | null>(null);
  const [tried, setTried] = useState(false);
  const [minDate, setMinDate] = useState('');

  useEffect(() => {
    setMinDate(today());
    try {
      setName(localStorage.getItem(NAME_KEY) ?? '');
    } catch {
      /* ignore */
    }
    const items = loadCart();
    setCart(items);
    if (!items.length) {
      setStatus('ready');
      return;
    }
    const ids = [...new Set(items.map((i) => i.pid))].join(',');
    fetch(`/api/cart-data?ids=${ids}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d: { products?: CartProduct[] }) => {
        const map: Record<number, CartProduct> = {};
        (d.products ?? []).forEach((p) => (map[p.id] = p));
        setInfo(map);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  const update = (next: CartLine[], keepSel = false) => {
    saveCart(next);
    setCart([...next]);
    if (!keepSel) setSel([]); // indexes shift after removals
  };

  const { lines, total, hasOnRequest, orderable } = useMemo(() => {
    let total = 0;
    let hasOnRequest = false;
    let orderable = 0;
    const lines: Line[] = (cart ?? []).map((it, idx) => {
      const p = info[it.pid];
      if (!p) return { idx, it, extras: [], bad: c.gone };
      const v = it.vid ? p.variations.find((x) => x.id === it.vid) ?? null : null;
      const extras = (it.addons ?? []).map((aid) => p.addons.find((a) => a.id === aid));
      if ((it.vid && !v) || extras.some((a) => !a)) return { idx, it, p, extras: [], bad: c.optionGone };
      const ex = extras as Opt[];
      if (!it.vid && p.variations.length) return { idx, it, p, extras: ex, bad: c.chooseAgain };
      if (!p.active) return { idx, it, p, v, extras: ex, bad: c.soldOut };
      const base = v ? v.price : p.price;
      const unit = base === null ? null : base + ex.reduce((s, a) => s + a.price, 0);
      if (unit === null) hasOnRequest = true;
      else total += unit * it.qty;
      orderable++;
      return { idx, it, p, v, extras: ex, unit };
    });
    return { lines, total, hasOnRequest, orderable };
  }, [cart, info, c]);

  if (status === 'loading' || cart === null) {
    return <p className="muted center">{c.loading}</p>;
  }
  if (status === 'error') {
    return (
      <div className="empty">
        <h3>{c.loadErrTitle}</h3>
        <p>{c.loadErrText}</p>
      </div>
    );
  }
  if (!cart.length) {
    return (
      <div className="empty">
        <div className="empty-icon">🛒</div>
        <h3>{c.emptyTitle}</h3>
        <p>{c.emptyText}</p>
        <Link className="btn btn-primary" href="/products">{c.browse}</Link>
      </div>
    );
  }

  // ---- validation ----
  const errors = {
    name: name.trim() === '' ? c.errName : '',
    area: method === 'delivery' && areas.length > 0 && !area ? c.errArea : '',
    date: date === '' ? c.errDate : '',
    pin: method === 'delivery' && !pin ? c.errPin : '',
  };
  const valid = !errors.name && !errors.area && !errors.date && !errors.pin;

  // COD delivery fee from the pinned distance (delivery only)
  const fee = method === 'delivery' && pin ? codFee(pin.km) : 0;
  const grand = total + fee;
  const kmText = pin ? `${pin.km.toFixed(1)} km` : '';

  const optText = (l: Line) => {
    const parts: string[] = [];
    if (l.v) parts.push(l.v.name);
    const extra = l.extras.map((a) => `+ ${a.name}`).join(', ');
    return [parts.length ? `(${parts[0]})` : '', extra].filter(Boolean).join(' ');
  };

  const buildLink = (orderId?: number) => {
    const m = c.msg;
    const ok = lines.filter((l) => !l.bad);
    let msg = `${m.greeting}\n`;
    if (orderId) msg += `${m.orderNo} #${orderId}\n`;
    msg += '\n';
    ok.forEach((l, i) => {
      const price = l.unit === null || l.unit === undefined ? m.priceOnRequest : money(l.unit * l.it.qty);
      const opt = optText(l);
      msg += `${i + 1}. ${l.p!.name}${opt ? ' ' + opt : ''} x${l.it.qty} - ${price}\n`;
    });
    if (fee) {
      msg += `\n${m.subtotal}: ${money(total)}`;
      msg += `\n${m.codFee} (${kmText}): ${money(fee)}`;
    }
    msg += `\n${m.total}: ${money(grand)}`;
    if (hasOnRequest) msg += ` ${m.excl}`;
    msg += `\n\n${m.name}: ${name.trim()}`;
    msg += `\n${m.method}: ${method === 'delivery' ? `${c.delivery}${area ? ` - ${area}` : ''}` : c.pickup}`;
    if (method === 'delivery' && pin) {
      msg += `\n${m.location}: https://www.google.com/maps?q=${pin.lat.toFixed(6)},${pin.lng.toFixed(6)}`;
    }
    msg += `\n${m.date}: ${fmtDate(date)}`;
    if (time) msg += `\n${m.time}: ${fmtTime(time)}`;
    const n = note.trim();
    if (n) msg += `\n${m.note}: ${n}`;
    msg += `\n\n${m.thanks}`;
    return `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
  };

  /** Save the order first (so it shows in Admin > Orders), then open WhatsApp. */
  const placeOrder = async () => {
    if (!orderable || !valid) {
      setTried(true);
      return;
    }
    if (sending) return;
    setSending(true);
    // Open the tab now (inside the click) so mobile browsers don't block it as a pop-up.
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    let orderId: number | undefined;
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, method, area: method === 'delivery' ? area : '', date, time, note, lang,
          ...(method === 'delivery' && pin ? { lat: pin.lat, lng: pin.lng, distance_km: pin.km } : {}),
          items: lines.filter((l) => !l.bad).map((l) => ({
            pid: l.it.pid, vid: l.it.vid || 0, qty: l.it.qty, addons: l.it.addons ?? [],
          })),
        }),
      });
      if (res.ok) orderId = (await res.json()).id;
    } catch {
      /* still send the WhatsApp message even if saving failed */
    }
    const link = buildLink(orderId);
    if (win) win.location.href = link;
    else window.location.href = link;
    setSending(false);
  };

  const inc = (i: number) => update(cart.map((x, k) => (k === i ? { ...x, qty: Math.min(99, x.qty + 1) } : x)), true);
  const dec = (i: number) => update(cart.map((x, k) => (k === i ? { ...x, qty: Math.max(1, x.qty - 1) } : x)), true);
  const rm = (i: number) => update(cart.filter((_, k) => k !== i));
  const clear = () => {
    if (confirm(c.clearConfirm)) update([]);
  };
  const toggleSel = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  const allSel = sel.length === cart.length;
  const toggleAll = () => setSel(allSel ? [] : cart.map((_, i) => i));
  const rmSelected = () => {
    if (sel.length && confirm(c.removeSelectedConfirm(sel.length))) update(cart.filter((_, k) => !sel.includes(k)));
  };
  const selBox = (i: number) => (
    <label className="ci-check" title={c.select}>
      <input type="checkbox" checked={sel.includes(i)} onChange={() => toggleSel(i)} aria-label={c.select} />
    </label>
  );

  const showErr = (msg: string) => (tried && msg ? <span className="field-err">{msg}</span> : null);

  return (
    <div className="cart-layout">
      <div className="cart-list">
        <div className="cart-toolbar">
          <label className="cart-selall">
            <input type="checkbox" checked={allSel} onChange={toggleAll} /> {c.selectAll}
          </label>
          <button className="btn btn-outline btn-sm" type="button" disabled={!sel.length} onClick={rmSelected}>
            {c.removeSelected(sel.length)}
          </button>
        </div>
        {lines.map((l) => {
          const pname = l.p ? l.p.name : c.unknown;
          const opt = l.v || l.extras.length ? (
            <span className="ci-opt">
              {[l.v?.name, ...l.extras.map((a) => `+ ${a.name}`)].filter(Boolean).join(' · ')}
            </span>
          ) : null;
          // eslint-disable-next-line @next/next/no-img-element
          const img = l.p ? <img src={l.p.image} alt="" /> : null;
          if (l.bad) {
            return (
              <div key={l.idx} className={`cart-item is-unavailable${sel.includes(l.idx) ? ' is-selected' : ''}`}>
                {selBox(l.idx)}
                <div className="ci-img">{img}</div>
                <div className="ci-info"><strong>{pname}</strong>{opt}<span className="ci-bad">{l.bad}</span></div>
                <button className="ci-remove" aria-label={c.remove} onClick={() => rm(l.idx)}>✕</button>
              </div>
            );
          }
          const onRequest = l.unit === null || l.unit === undefined;
          return (
            <div key={l.idx} className={`cart-item${sel.includes(l.idx) ? ' is-selected' : ''}`}>
              {selBox(l.idx)}
              <Link className="ci-img" href={l.p!.url}>{img}</Link>
              <div className="ci-info">
                <Link href={l.p!.url}><strong>{pname}</strong></Link>{opt}
                <span className="ci-unit">{onRequest ? c.onRequest : `${money(l.unit!)} ${c.each}`}</span>
              </div>
              <div className="qty-box sm">
                <button type="button" aria-label={t.detail.decrease} onClick={() => dec(l.idx)}>−</button>
                <span>{l.it.qty}</span>
                <button type="button" aria-label={t.detail.increase} onClick={() => inc(l.idx)}>+</button>
              </div>
              <div className="ci-sub">{onRequest ? c.onRequest : money(l.unit! * l.it.qty)}</div>
              <button className="ci-remove" aria-label={c.remove} onClick={() => rm(l.idx)}>✕</button>
            </div>
          );
        })}
        <button className="btn btn-outline btn-sm" id="clearCart" type="button" onClick={clear}>{c.clear}</button>
      </div>

      <aside className="cart-summary">
        <h3>{c.summary}</h3>
        <div className="sum-row">
          <span>{c.items}</span>
          <span>{lines.filter((l) => !l.bad).reduce((a, l) => a + l.it.qty, 0)}</span>
        </div>
        {method === 'delivery' && (
          <>
            <div className="sum-row"><span>{c.subtotal}</span><span>{money(total)}</span></div>
            <div className="sum-row">
              <span>{c.distance}</span>
              <span>{pin ? `${kmText}${pin.checking ? '…' : pin.road ? '' : ` (${c.straight})`}` : '—'}</span>
            </div>
            <div className="sum-row">
              <span>{c.codFee}</span>
              <span>{pin ? money(fee) : c.pinFirst}</span>
            </div>
          </>
        )}
        <div className="sum-row total"><span>{c.total}</span><span>{money(grand)}</span></div>
        {hasOnRequest && <p className="hint">{c.onRequestHint}</p>}
        {lines.some((l) => l.bad) && <p className="hint warn">{c.badHint}</p>}

        <h4>{c.details}</h4>
        <div className="order-form">
          <label>
            {c.name} *
            <input
              type="text"
              value={name}
              maxLength={60}
              placeholder={c.namePh}
              autoComplete="name"
              onChange={(e) => {
                setName(e.target.value);
                try {
                  localStorage.setItem(NAME_KEY, e.target.value);
                } catch {
                  /* ignore */
                }
              }}
            />
            {showErr(errors.name)}
          </label>

          <div>
            <span className="form-label">{c.method} *</span>
            <div className="seg">
              {(['pickup', 'delivery'] as const).map((m) => (
                <label key={m} className={method === m ? 'on' : ''}>
                  <input type="radio" name="method" checked={method === m} onChange={() => setMethod(m)} />
                  {m === 'pickup' ? `🏪 ${c.pickup}` : `🛵 ${c.delivery}`}
                </label>
              ))}
            </div>
          </div>

          {method === 'delivery' && (
            <label>
              {c.area} *
              {areas.length > 0 ? (
                <select value={area} onChange={(e) => setArea(e.target.value)}>
                  <option value="">{c.chooseArea}</option>
                  {areas.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              ) : (
                <input type="text" value={area} onChange={(e) => setArea(e.target.value)} />
              )}
              {showErr(errors.area)}
            </label>
          )}

          {method === 'delivery' && (
            <div>
              <span className="form-label">{c.pinTitle} *</span>
              <DeliveryMap store={store} value={pin} onChange={setPin} />
              {showErr(errors.pin)}
              <span className="hint">{c.codRule(COD_RADIUS_KM)}</span>
            </div>
          )}

          <div className="row2">
            <label>
              {c.date} *
              <input type="date" value={date} min={minDate} onChange={(e) => setDate(e.target.value)} />
              {showErr(errors.date)}
            </label>
            <label>
              {c.time}
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          </div>

          <label>
            {c.note}
            <textarea
              id="orderNote"
              rows={3}
              maxLength={300}
              placeholder={c.notePh}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>

        <button
          id="waOrder"
          type="button"
          className={`btn btn-wa btn-lg ${orderable ? '' : 'disabled'}`}
          onClick={placeOrder}
          disabled={sending}
        >
          {sending ? c.saving : c.orderWa}
        </button>
        <p className="hint">{c.waHint}</p>
      </aside>
    </div>
  );
}
