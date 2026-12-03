'use client';
import { useEffect, useState } from 'react';
import { useT } from '@/components/LangProvider';
import { money } from '@/lib/format';

interface TrackedOrder {
  id: number;
  status: 'new' | 'confirmed' | 'completed' | 'cancelled';
  created_at: string;
  wanted_date: string | null;
  method: 'pickup' | 'delivery';
  customer: string;
  total: number;
  cod_fee: number;
  on_request: boolean;
  items: { name: string; variation: string | null; addons: string | null; qty: number; unit_price: number | null }[];
}

const PHONE_KEY = 'emce_customer_phone'; // same key the cart remembers the phone under
const STEPS = ['new', 'confirmed', 'completed'] as const;

const fmtYmd = (v: string) => v.slice(0, 10).split('-').reverse().join('/');
const fmtWhen = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kuala_Lumpur',
  }).format(new Date(iso));

/** Order number + phone form, then the order's status timeline and items. */
export default function TrackOrder({ initialOrder, wa }: { initialOrder: string; wa: string }) {
  const { t } = useT();
  const k = t.track;
  const [orderNo, setOrderNo] = useState(initialOrder);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  // Prefill the phone saved by the cart on this device
  useEffect(() => {
    try {
      setPhone(localStorage.getItem(PHONE_KEY) ?? '');
    } catch {
      /* ignore */
    }
  }, []);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    const no = orderNo.trim().replace(/^#/, '');
    if (!/^\d+$/.test(no)) return setErr(k.errOrder);
    if (phone.replace(/\D/g, '').length < 9) return setErr(k.errPhone);
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: no, phone }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.order) setOrder(d.order as TrackedOrder);
      else setErr(res.status === 404 || res.status === 400 ? k.notFound : k.unavailable);
    } catch {
      setErr(k.unavailable);
    }
    setBusy(false);
  };

  if (order) {
    const step = STEPS.indexOf(order.status as (typeof STEPS)[number]);
    const cod = Number(order.cod_fee) || 0;
    const askText = `${k.order} #${order.id}`;
    return (
      <div className="track-card track-result">
        <div className="track-head">
          <div>
            <span className="track-kicker">{k.order} #{order.id}</span>
            <h2>{k.hi(order.customer)}</h2>
          </div>
          <span className={`track-badge st-${order.status}`}>
            {order.status === 'cancelled' ? k.cancelled : k.steps[order.status]}
          </span>
        </div>

        {order.status === 'cancelled' ? (
          <p className="track-cancelled">{k.stepText.cancelled}</p>
        ) : (
          <>
            <ol className="track-steps">
              {STEPS.map((s, i) => (
                <li key={s} className={i < step || order.status === 'completed' ? 'done' : i === step ? 'current' : ''}>
                  <span className="track-dot">{i < step || order.status === 'completed' ? '✓' : i + 1}</span>
                  <span>{k.steps[s]}</span>
                </li>
              ))}
            </ol>
            <p className="track-msg">{k.stepText[order.status]}</p>
          </>
        )}

        <dl className="track-meta">
          <div><dt>{k.placed}</dt><dd>{fmtWhen(order.created_at)}</dd></div>
          {order.wanted_date && <div><dt>{k.wanted}</dt><dd>{fmtYmd(order.wanted_date)}</dd></div>}
          <div><dt>{k.method}</dt><dd>{order.method === 'delivery' ? t.cart.delivery : t.cart.pickup}</dd></div>
        </dl>

        <h3 className="track-sub">{k.items}</h3>
        <ul className="track-items">
          {order.items.map((it, i) => (
            <li key={i}>
              <span>
                {it.qty}× <strong>{it.name}</strong>
                {(it.variation || it.addons) && (
                  <small>{[it.variation, it.addons ? `+ ${it.addons}` : null].filter(Boolean).join(' · ')}</small>
                )}
              </span>
              <span>{it.unit_price === null ? t.cart.onRequest : money(Number(it.unit_price) * it.qty)}</span>
            </li>
          ))}
        </ul>
        {cod > 0 && <div className="track-row"><span>{k.codFee}</span><span>{money(cod)}</span></div>}
        <div className="track-row track-total">
          <span>{k.total}{order.on_request ? ` ${k.excl}` : ''}</span>
          <span>{money(Number(order.total) + cod)}</span>
        </div>

        <div className="track-actions">
          <button type="button" className="btn btn-outline" onClick={() => setOrder(null)}>{k.another}</button>
          <a className="btn btn-wa" href={`https://wa.me/${wa}?text=${encodeURIComponent(askText)}`} target="_blank" rel="noopener">
            {k.askWa}
          </a>
        </div>
      </div>
    );
  }

  return (
    <form className="track-card track-form" onSubmit={check} noValidate>
      <label>
        {k.orderNo}
        <input
          type="text"
          inputMode="numeric"
          value={orderNo}
          maxLength={13}
          placeholder={k.orderPh}
          onChange={(e) => setOrderNo(e.target.value)}
        />
      </label>
      <label>
        {k.phone}
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          maxLength={20}
          placeholder={k.phonePh}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      {err && <p className="field-err" role="alert">{err}</p>}
      <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>{busy ? k.checking : k.check}</button>
      <p className="hint">{k.where}</p>
    </form>
  );
}
