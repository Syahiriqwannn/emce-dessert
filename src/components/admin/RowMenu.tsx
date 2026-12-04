'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * ⋮ (MoreVertical) button with a dropdown of row actions. Fixed-position so a table's scroll box
 * doesn't clip it. Items use className "row-menu-item" (add "danger" for destructive ones).
 * `children` gets a `close` function for items that should close the menu (forms submit as normal).
 */
export default function RowMenu({
  label,
  height = 200,
  children,
}: {
  label: string; // accessible name, e.g. "Actions for Chocolate Cake"
  height?: number; // rough menu height, used to open upwards near the bottom of the screen
  children: (close: () => void) => React.ReactNode;
}) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    menuRef.current?.querySelector<HTMLElement>('.row-menu-item')?.focus();
    const close = () => setPos(null);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !btnRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      btnRef.current?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [pos]);

  const toggle = () => {
    if (pos) return setPos(null);
    const r = btnRef.current!.getBoundingClientRect();
    const top = r.bottom + height > window.innerHeight ? Math.max(8, r.top - height) : r.bottom + 4;
    setPos({ top, right: Math.max(8, window.innerWidth - r.right) });
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="row-menu-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={!!pos}
        onClick={toggle}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>
      {pos && (
        <div ref={menuRef} className="row-menu" role="menu" style={{ top: pos.top, right: pos.right }}>
          {children(() => setPos(null))}
        </div>
      )}
    </>
  );
}
