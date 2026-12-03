'use client';
import { useState } from 'react';
import { saveFeaturedOrderAction } from '@/app/(admin)/admin/actions';

export interface FeaturedItem {
  id: number;
  name: string;
  image: string;
  active: boolean;
}

/**
 * Drag featured products into the order the homepage shows them.
 * Drag the rows (desktop) or use ▲ ▼ (phones / keyboard), then Save.
 */
export default function FeaturedOrder({ items }: { items: FeaturedItem[] }) {
  const [order, setOrder] = useState(items);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const [open, setOpen] = useState(true);

  const changed = order.some((it, i) => it.id !== items[i]?.id);

  const moveTo = (id: number, to: number) =>
    setOrder((cur) => {
      const from = cur.findIndex((x) => x.id === id);
      if (from < 0 || to < 0 || to >= cur.length || from === to) return cur;
      const next = [...cur];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });

  if (!items.length) return null;

  return (
    <div className="card fo">
      <div className="card-head">
        <div>
          <h2>★ Featured order</h2>
          <p className="hint fo-sub">The order featured products appear on the homepage. Drag to rearrange.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Hide' : `Show (${items.length})`}
        </button>
      </div>

      {open && (
        <>
          <ol className="fo-list">
            {order.map((it, i) => (
              <li
                key={it.id}
                className={`fo-item${dragId === it.id ? ' is-dragging' : ''}${overId === it.id && dragId !== it.id ? ' is-over' : ''}`}
                draggable
                onDragStart={(e) => {
                  setDragId(it.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(it.id));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragId !== null && dragId !== it.id) {
                    setOverId(it.id);
                    moveTo(dragId, i);
                  }
                }}
                onDrop={(e) => e.preventDefault()}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
              >
                <span className="fo-grip" aria-hidden="true">⠿</span>
                <span className="fo-pos">{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.image} alt="" />
                <span className="fo-name">
                  {it.name}
                  {!it.active && <span className="badge off">Sold out</span>}
                </span>
                <span className="fo-btns">
                  <button type="button" onClick={() => moveTo(it.id, i - 1)} disabled={i === 0} aria-label={`Move ${it.name} up`}>▲</button>
                  <button type="button" onClick={() => moveTo(it.id, i + 1)} disabled={i === order.length - 1} aria-label={`Move ${it.name} down`}>▼</button>
                </span>
              </li>
            ))}
          </ol>
          <form action={saveFeaturedOrderAction} className="fo-actions">
            <input type="hidden" name="ids" value={order.map((x) => x.id).join(',')} />
            {changed && <span className="fo-dirty">Order changed. Save to update the homepage.</span>}
            <button type="button" className="btn btn-outline btn-sm" disabled={!changed} onClick={() => setOrder(items)}>Reset</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!changed}>Save order</button>
          </form>
        </>
      )}
    </div>
  );
}
