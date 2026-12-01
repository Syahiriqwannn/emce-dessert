'use client';
import { useEffect } from 'react';

/** Flash message from ?ok= / ?err=; removes the code from the URL so a refresh doesn't repeat it. */
export default function Flash({ flash }: { flash: { type: 'success' | 'error'; msg: string } | null }) {
  useEffect(() => {
    if (!flash) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('ok');
    url.searchParams.delete('err');
    url.searchParams.delete('n');
    url.searchParams.delete('kb');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, [flash]);

  if (!flash) return null;
  return <div className={`alert alert-${flash.type}`}>{flash.msg}</div>;
}
