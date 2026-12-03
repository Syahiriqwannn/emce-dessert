'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cartCount, onCartChange } from '@/lib/cart';
import { LangToggle, useT } from '@/components/LangProvider';

export default function Navbar({ waHref }: { waHref: string }) {
  const { t } = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [count, setCount] = useState(0);
  const linksRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Cart badge
  useEffect(() => {
    const update = () => setCount(cartCount());
    update();
    return onCartChange(update);
  }, []);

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
          {item('products', '/#featured-products', t.nav.products)}
          <Link href="/#categories" onClick={(e) => go(e, '/#categories')}>{t.nav.categories}</Link>
          {item('about', '/#about-us', t.nav.about)}
          {item('contact', '/#contact', t.nav.contact)}
          {item('track', '/track', t.nav.track)}
          <Link
            className={`nav-cart${active('cart') ? ' active' : ''}`}
            href="/cart"
            title={t.nav.cartTitle}
            onClick={() => setOpen(false)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="21" r="1.2" /><circle cx="19" cy="21" r="1.2" />
              <path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.5L22 7H6" />
            </svg>
            {t.nav.cart} <span className="cart-count" id="cartCount" hidden={count < 1}>{count}</span>
          </Link>
          <LangToggle />
          {/* plain <a>: the admin area has its own root layout + stylesheet */}
          <a className="nav-admin" href="/admin/login" title={t.nav.adminTitle}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            {t.nav.admin}
          </a>
          <a className="btn btn-wa btn-sm nav-cta" target="_blank" rel="noopener" href={waHref}>{t.nav.whatsapp}</a>
        </nav>
      </div>
    </header>
  );
}
