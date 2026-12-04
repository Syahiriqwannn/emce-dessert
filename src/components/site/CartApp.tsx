'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { codFee, COD_RADIUS_KM, type LatLng } from '@/lib/delivery';
import type { Pin } from './DeliveryMap';
import { useEffect, useMemo, useState } from 'react';
import { saveCart, useCart, type CartLine } from '@/lib/cart';
import { money } from '@/lib/format';
import { normaliseWhatsApp } from '@/lib/validate';
import { dateProblem, earliestDate, WEEKDAYS, type BookingInfo, type DateProblem } from '@/lib/booking';
import OrderDatePicker from './OrderDatePicker';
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
  store: LatLng; // store origin for the delivery distance
  booking: BookingInfo; // order date rules from Admin > Order Dates
  step: 'cart' | 'checkout'; // /cart = items only, /checkout = customer details + send
}

// Leaflet needs the browser, so the map loads only on the client
const DeliveryMap = dynamic(() => import('./DeliveryMap'), {
  ssr: false,
  loading: () => <div className="dmap-box dmap-loading" />,
});

const NAME_KEY = 'emce_customer_name';
const PHONE_KEY = 'emce_customer_phone';
const ADDRESS_KEY = 'emce_customer_address';

/** Remember the customer's details on this device for next time. */
/** A saved detail ('' on the server; the form only shows after hydration, so there's no mismatch). */
const stored = (key: string) => {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
};

const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
};

/** 2026-01-12 -> 12/01/2026 */
const fmtDate = (v: string) => v.split('-').reverse().join('/');

const LOCLINK_KEY = 'emce_customer_loclink';

/**
 * Pull a usable link out of whatever was pasted (Google Maps, Waze, Apple Maps, short/share links,
 * any http(s) URL, or geo:). Share text like "Check this place https://…" is fine.
 * Adds https:// when it is missing. '' = empty, null = nothing link-like found.
 */
function cleanLocLink(raw: string): string | null {
  const v = raw.trim();
  if (!v) return '';
  const tidy = (u: string) => u.replace(/[.,;:!?)\]}'"]+$/, '');
  const web = v.match(/https?:\/\/[^\s<>"']+/i);
  if (web) return tidy(web[0]);
  const geo = v.match(/\bgeo:[^\s<>"']+/i);
  if (geo) return tidy(geo[0]);
  const bare = v.match(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#][^\s<>"']*)?/i); // e.g. maps.app.goo.gl/abc
  return bare ? `https://${tidy(bare[0])}` : null;
}

/** Cart (/cart: review items) and checkout (/checkout: order details, then send through WhatsApp). */
export default function CartApp({ wa, store, booking, step }: Props) {
  const { t, lang } = useT();
  const c = t.cart;
  const [sending, setSending] = useState(false);
  const cart = useCart(); // null until hydrated, then live from localStorage
  // Fresh product data by id (null = no longer available), fetched for ids we don't have yet
  const [info, setInfo] = useState<Record<number, CartProduct | null>>({});
  const [loadError, setLoadError] = useState(false);
  const [sel, setSel] = useState<number[]>([]); // selected line indexes (multi-select)

  // Order details (name / phone / address remembered on this device)
  const [name, setName] = useState(() => stored(NAME_KEY));
  const [phone, setPhone] = useState(() => stored(PHONE_KEY));
  const [address, setAddress] = useState(() => stored(ADDRESS_KEY));
  const [method, setMethod] = useState<'pickup' | 'delivery'>('pickup');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  // Optional map link (delivery only), remembered on this device like the address
  const [locLink, setLocLink] = useState(() => stored(LOCLINK_KEY));
  const locUrl = cleanLocLink(locLink); // the link that is actually sent
  const [pin, setPin] = useState<Pin | null>(null);
  const [tried, setTried] = useState(false);
  // Fully-booked days (from the server; grows if someone takes the last slot while this page is open)
  const [full, setFull] = useState<string[]>(booking.full);
  const [rejected, setRejected] = useState<{ date: string; why: DateProblem } | null>(null); // refused by the server
  const { rules, today } = booking;
  const minDate = earliestDate(rules, today, full);

  // Load prices / availability for products in the cart that we haven't fetched yet
  const missing = cart ? [...new Set(cart.map((i) => i.pid))].filter((id) => !(id in info)).join(',') : '';
  useEffect(() => {
    if (!missing) return;
    let stale = false;
    fetch(`/api/cart-data?ids=${missing}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d: { products?: CartProduct[] }) => {
        if (stale) return;
        setInfo((prev) => {
          const next = { ...prev };
          for (const id of missing.split(',')) next[Number(id)] = null; // not returned = gone
          for (const p of d.products ?? []) next[p.id] = p;
          return next;
        });
      })
      .catch(() => {
        if (!stale) setLoadError(true);
      });
    return () => {
      stale = true;
    };
  }, [missing]);

  const update = (next: CartLine[], keepSel = false) => {
    saveCart(next); // useCart() re-renders with the new cart
    if (!keepSel) setSel([]); // indexes shift after removals
  };

  const { lines, total, hasOnRequest, orderable } = useMemo(() => {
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
      return { idx, it, p, v, extras: ex, unit };
    });
    const ok = lines.filter((l) => !l.bad);
    return {
      lines,
      total: ok.reduce((sum, l) => (l.unit == null ? sum : sum + l.unit * l.it.qty), 0),
      hasOnRequest: ok.some((l) => l.unit === null),
      orderable: ok.length,
    };
  }, [cart, info, c]);

  const status: 'loading' | 'ready' | 'error' = loadError ? 'error' : cart === null || missing ? 'loading' : 'ready';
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
  function dateErr(p: DateProblem | null): string {
    if (p === 'missing') return c.errDate;
    if (p === 'early') return c.errDateEarly(fmtDate(minDate));
    if (p === 'closed') return c.errDateClosed;
    if (p === 'full') return c.errDateFull;
    return '';
  }
  const days = WEEKDAYS[lang === 'en' ? 'en' : 'ms'];
  const errors = {
    name: name.trim() === '' ? c.errName : '',
    phone: normaliseWhatsApp(phone) ? '' : c.errPhone,
    address: method === 'delivery' && address.trim() === '' ? c.errAddress : '',
    date: dateErr(dateProblem(date, rules, today, full) ?? (rejected?.date === date ? rejected.why : null)),
    pin: method === 'delivery' && !pin ? c.errPin : '',
    locLink: method === 'delivery' && locUrl === null ? c.errLocLink : '',
  };
  const valid = Object.values(errors).every((e) => !e);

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
    msg += `\n${m.phone}: ${phone.trim()}`;
    msg += `\n${m.method}: ${method === 'delivery' ? c.delivery : c.pickup}`;
    if (method === 'delivery') msg += `\n${m.address}: ${address.trim()}`;
    if (method === 'delivery' && pin) {
      msg += `\n${m.location}: https://www.google.com/maps?q=${pin.lat.toFixed(6)},${pin.lng.toFixed(6)}`;
    }
    if (method === 'delivery' && locUrl) msg += `\n${m.locLink}: ${locUrl}`;
    msg += `\n${m.date}: ${fmtDate(date)}`;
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
          name, phone, address: method === 'delivery' ? address : '', method, date, note, lang,
          ...(method === 'delivery' && pin ? { lat: pin.lat, lng: pin.lng, distance_km: pin.km } : {}),
          items: lines.filter((l) => !l.bad).map((l) => ({
            pid: l.it.pid, vid: l.it.vid || 0, qty: l.it.qty, addons: l.it.addons ?? [],
          })),
        }),
      });
      if (res.ok) orderId = (await res.json()).id;
      else if (res.status === 409) {
        // The date became unavailable (e.g. the day just filled up): don't send, let them pick again
        const why = ((await res.json().catch(() => ({}))) as { error?: string }).error;
        if (why === 'full') setFull((f) => [...new Set([...f, date])]);
        setRejected({ date, why: why === 'early' || why === 'closed' || why === 'full' ? why : 'closed' });
        win?.close();
        setTried(true);
        setSending(false);
        document.getElementById('orderDate')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    } catch {
      /* still send the WhatsApp message even if saving failed */
    }
    const link = buildLink(orderId);
    if (win) win.location.assign(link);
    else window.location.assign(link);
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

  if (step === 'cart') {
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
          <div className="sum-head">
            <h3>{c.summary}</h3>
            <span className="sum-chip">
              {c.items}: {lines.filter((l) => !l.bad).reduce((a, l) => a + l.it.qty, 0)}
            </span>
          </div>
          <div className="sum-row total"><span>{c.subtotal}</span><span>{money(total)}</span></div>
          {hasOnRequest && <p className="hint">{c.onRequestHint}</p>}
          {lines.some((l) => l.bad) && <p className="hint warn">{c.badHint}</p>}
          <Link
            className={`btn btn-primary cart-proceed ${orderable ? '' : 'disabled'}`}
            href="/checkout"
            aria-disabled={!orderable}
          >
            {c.proceed}
          </Link>
          <p className="hint">{c.feeLater}</p>
        </aside>
      </div>
    );
  }

  // ---- checkout: customer details + read-only order summary ----
  return (
    <div className="cart-layout">
      <div className="checkout-main">
        <Link className="checkout-back" href="/cart">{c.backToCart}</Link>
        <h3>{c.details}</h3>
        <div className="order-form">
          <div className="row2 contact">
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
                remember(NAME_KEY, e.target.value);
              }}
            />
            {showErr(errors.name)}
          </label>

          <label>
            {c.phone} *
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              maxLength={20}
              placeholder={c.phonePh}
              autoComplete="tel"
              onChange={(e) => {
                setPhone(e.target.value);
                remember(PHONE_KEY, e.target.value);
              }}
            />
            {showErr(errors.phone)}
          </label>
          </div>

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
              {c.address} *
              <textarea
                rows={3}
                maxLength={300}
                placeholder={c.addressPh}
                autoComplete="street-address"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  remember(ADDRESS_KEY, e.target.value);
                }}
              />
              {showErr(errors.address)}
            </label>
          )}

          {method === 'delivery' && (
            <label>
              {c.locLink}
              <input
                type="text" /* not "url": the browser would reject links without https:// */
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={locLink}
                maxLength={1000}
                placeholder={c.locLinkPh}
                onChange={(e) => {
                  setLocLink(e.target.value);
                  remember(LOCLINK_KEY, e.target.value);
                }}
              />
              {showErr(errors.locLink)}
              <span className="hint">{c.locLinkHint}</span>
            </label>
          )}

          {method === 'delivery' && (
            <div>
              <span className="form-label">{c.pinTitle} *</span>
              <DeliveryMap store={store} value={pin} onChange={setPin} address={address} />
              {showErr(errors.pin)}
              <span className="hint">{c.codRule(COD_RADIUS_KM)}</span>
            </div>
          )}

          <div>
            <span className="form-label">{c.date} *</span>
            <OrderDatePicker
              id="orderDate"
              value={date}
              onChange={setDate}
              rules={rules}
              today={today}
              full={full}
              minDate={minDate}
            />
            {showErr(errors.date)}
            <span className="hint date-rules">
              {c.dateEarliest(fmtDate(minDate))}
              {rules.closedWeekdays.length > 0 && <> · {c.dateClosedOn(rules.closedWeekdays.map((d) => days[d]).join(', '))}</>}
            </span>
          </div>

          <label>
            {c.note}
            <textarea
              id="orderNote"
              rows={2}
              maxLength={300}
              placeholder={c.notePh}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>
      </div>

      <aside className="cart-summary">
        <div className="sum-head">
          <h3>{c.summary}</h3>
          <span className="sum-chip">
            {c.items}: {lines.filter((l) => !l.bad).reduce((a, l) => a + l.it.qty, 0)}
          </span>
        </div>
        <ul className="co-items">
          {lines.filter((l) => !l.bad).map((l) => (
            <li key={l.idx}>
              <span className="co-name">
                {l.p!.name} <small>× {l.it.qty}</small>
                {(l.v || l.extras.length > 0) && (
                  <small className="co-opt">{[l.v?.name, ...l.extras.map((a) => `+ ${a.name}`)].filter(Boolean).join(' · ')}</small>
                )}
              </span>
              <span>{l.unit == null ? c.onRequest : money(l.unit * l.it.qty)}</span>
            </li>
          ))}
        </ul>
        {method === 'delivery' && (
          <div className="sum-grid">
            <div className="sum-cell">
              <span>{c.subtotal}</span>
              <strong>{money(total)}</strong>
            </div>
            <div className="sum-cell">
              <span>{c.codFee}</span>
              <strong className={pin ? '' : 'is-pending'}>{pin ? money(fee) : c.pinFirst}</strong>
              {pin && (
                <small>{c.distance}: {kmText}{pin.checking ? '…' : pin.road ? '' : ` (${c.straight})`}</small>
              )}
            </div>
          </div>
        )}
        <div className="sum-row total"><span>{c.total}</span><span>{money(grand)}</span></div>
        {hasOnRequest && <p className="hint">{c.onRequestHint}</p>}
        {lines.some((l) => l.bad) && <p className="hint warn">{c.badHint}</p>}

        <button
          id="waOrder"
          type="button"
          className={`btn btn-wa cart-proceed ${orderable ? '' : 'disabled'}`}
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
