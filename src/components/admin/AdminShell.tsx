'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { logoutAction } from '@/app/(admin)/admin/actions';

const NAV = [
  { key: 'sales', href: '/admin/sales', label: 'Sales Report', icon: '📈' },
  { key: 'dashboard', href: '/admin', label: 'Dashboard', icon: '📊' },
  { key: 'orders', href: '/admin/orders', label: 'Orders', icon: '🧾' },
  { key: 'products', href: '/admin/products', label: 'Products', icon: '🍰' },
  { key: 'categories', href: '/admin/categories', label: 'Categories', icon: '🗂️' },
  { key: 'order-dates', href: '/admin/order-dates', label: 'Order Dates', icon: '📅' },
  { key: 'settings', href: '/admin/settings', label: 'Settings', icon: '⚙️' },
];

function pageInfo(path: string): { key: string; title: string } {
  if (path === '/admin') return { key: 'dashboard', title: 'Dashboard' };
  if (path === '/admin/products/new') return { key: 'products', title: 'Add Product' };
  if (/^\/admin\/products\/[^/]+\/edit$/.test(path)) return { key: 'products', title: 'Edit Product' };
  if (path.startsWith('/admin/products')) return { key: 'products', title: 'Products' };
  if (path.startsWith('/admin/orders')) return { key: 'orders', title: 'Orders' };
  if (path.startsWith('/admin/sales')) return { key: 'sales', title: 'Sales Report' };
  if (path.startsWith('/admin/categories')) return { key: 'categories', title: 'Categories' };
  if (path.startsWith('/admin/order-dates')) return { key: 'order-dates', title: 'Order Dates' };
  if (path.startsWith('/admin/settings')) return { key: 'settings', title: 'Website Settings' };
  return { key: '', title: 'Admin' };
}

/** Sidebar + top bar (replaces admin-header.php / admin-footer.php). */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { key, title } = pageInfo(pathname);

  // Close the mobile menu after navigating (adjusting state during render, no extra effect pass)
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  // Share the sticky top bar's real height (--topbar-h) so sticky panels can sit just below it
  const topbarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = topbarRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--topbar-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <aside className={`sidebar${open ? ' open' : ''}`} id="sidebar">
        <div className="sb-logo"><span>Emcè</span><small>Admin</small></div>
        <nav>
          {NAV.map((n) => (
            <Link key={n.key} href={n.href} className={key === n.key ? 'active' : ''}>
              {n.icon} {n.label}
            </Link>
          ))}
          <a href="/" target="_blank" rel="noopener">🌐 View Website</a>
        </nav>
        <form action={logoutAction} className="sb-logout">
          <button type="submit">🚪 Logout</button>
        </form>
      </aside>
      <div className="admin-main">
        <header className="topbar" ref={topbarRef}>
          <button className="menu-btn" onClick={() => setOpen((o) => !o)} aria-label="Menu">☰</button>
          <h1>{title}</h1>
        </header>
        <div className="admin-content">{children}</div>
      </div>
    </>
  );
}
