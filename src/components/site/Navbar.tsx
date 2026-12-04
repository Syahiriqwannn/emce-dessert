'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '@/lib/cart';
import { LangToggle, useT } from '@/components/LangProvider';

export default function Navbar({ waHref }: { waHref: string }) {
  const { t } = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const count = (useCart() ?? []).reduce((n, i) => n + (i.qty || 0), 0); // cart badge, live
  const linksRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [catOpen, setCatOpen] = useState(false); // "Catalog" dropdown
  const catRef = useRef<HTMLDivElement>(null);

  // Catalog dropdown: close on Escape or a click outside it
  useEffect(() => {
    if (!catOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setCatOpen(false);
      catRef.current?.querySelector('button')?.focus();
    };
    const onDown = (e: MouseEvent) => !catRef.current?.contains(e.target as Node) && setCatOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [catOpen]);

  // Navbar shadow after scrolling
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Mobile menu: close on Escape, outside click, or resize to desktop
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!linksRef.current?.contains(t) && !toggleRef.current?.contains(t)) setOpen(false);
    };
    const onResize = () => window.innerWidth > 960 && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const active = (key: string) => {
    switch (key) {
      case 'home': return pathname === '/';
      case 'products': return pathname.startsWith('/products');
      default: return pathname === '/' + key;
    }
  };
  const item = (key: string, href: string, label: string) => (
    <Link className={active(key) ? 'active' : undefined} href={href} onClick={(e) => go(e, href)}>
      {label}
    </Link>
  );

  /** Close the mobile menu; on the homepage, smooth-scroll to "/#section" links ourselves. */
  const go = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setOpen(false);
    setCatOpen(false);
    const hash = href.startsWith('/#') ? href.slice(1) : '';
    if (!hash || pathname !== '/' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const el = document.querySelector(hash);
    if (!el) return;
    e.preventDefault();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(null, '', hash);
  };

  return (
    <header className={`navbar${scrolled ? ' scrolled' : ''}`} id="navbar">
      <div className="container nav-inner">
        <Link className="logo" href="/">
          <span className="logo-main">Emcè</span>
          <span className="logo-sub">Dessert</span>
        </Link>
        <button
          ref={toggleRef}
          className={`nav-toggle${open ? ' open' : ''}`}
          id="navToggle"
          aria-label={t.nav.toggleMenu}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span></span><span></span><span></span>
        </button>
        <nav ref={linksRef} className={`nav-links${open ? ' open' : ''}`} id="navLinks">
          {item('home', '/', t.nav.home)}
          <div ref={catRef} className={`nav-drop${catOpen ? ' open' : ''}`}>
            <button
              type="button"
              className={`nav-drop-btn${active('products') ? ' active' : ''}`}
              aria-expanded={catOpen}
              aria-controls="catalogMenu"
              onClick={() => setCatOpen((o) => !o)}
            >
              {t.nav.catalog}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <div className="nav-drop-menu" id="catalogMenu">
              {item('products', '/#featured-products', t.nav.products)}
              <Link href="/#categories" onClick={(e) => go(e, '/#categories')}>{t.nav.categories}</Link>
            </div>
          </div>
          {item('about', '/#about-us', t.nav.about)}
          {item('contact', '/#contact', t.nav.contact)}
          <Link
            className={`nav-cart${active('cart') ? ' active' : ''}`}
            href="/cart"
            title={t.nav.cartTitle}
            aria-label={t.nav.cartTitle}
            onClick={() => setOpen(false)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="21" r="1.2" /><circle cx="19" cy="21" r="1.2" />
              <path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.5L22 7H6" />
            </svg>
            <span className="cart-count" id="cartCount" hidden={count < 1}>{count}</span>
          </Link>
          <LangToggle />
          <a
            className="btn btn-wa btn-sm nav-cta nav-wa"
            target="_blank"
            rel="noopener"
            href={waHref}
            title={t.nav.whatsapp}
            aria-label={t.nav.whatsapp}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.79-1.31l-.34-.2-3.56.93.95-3.47-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.23-9.43 9.43-9.43 2.52 0 4.89.98 6.67 2.77a9.37 9.37 0 0 1 2.76 6.67c0 5.2-4.23 9.43-9.43 9.43m8.02-17.45A11.27 11.27 0 0 0 12.05.72C5.8.72.71 5.8.71 12.05c0 2 .52 3.95 1.52 5.66L.62 23.5l5.94-1.56a11.3 11.3 0 0 0 5.42 1.38h.01c6.25 0 11.33-5.08 11.34-11.33 0-3.03-1.18-5.88-3.32-8.02" />
            </svg>
          </a>
        </nav>
      </div>
    </header>
  );
}
