import Link from 'next/link';
import ProductCard from '@/components/site/ProductCard';
import Nl2br from '@/components/Nl2br';
import { getCategoriesWithCounts, getFeaturedProducts, getSettings } from '@/lib/data';
import { categoryIcon, setting, waGeneral } from '@/lib/format';

export const dynamic = 'force-dynamic';

/** Homepage: hero, featured products, categories, about, contact. */
export default async function HomePage() {
  const [s, featured, cats] = await Promise.all([getSettings(), getFeaturedProducts(), getCategoriesWithCounts()]);
  const biz = setting(s, 'business_name', 'EMCÈ DESSERT');

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <span className="eyebrow">{setting(s, 'tagline', 'TASTE & SHARE')}</span>
          <h1>Sweet Moments, Made Special</h1>
          <p>Discover delicious homemade cakes and desserts from EMCÈ DESSERT.</p>
          <Link className="btn btn-cream btn-lg" href="/products">Explore Our Menu</Link>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow dark">Customer favourites</span>
            <h2>Featured Products</h2>
          </div>
          <div className="grid products-grid">
            {featured.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
          <div className="center mt"><Link className="btn btn-primary" href="/products">View All Products</Link></div>
        </div>
      </section>

      <section className="section section-beige" id="categories">
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow dark">Browse by type</span>
            <h2>Product Categories</h2>
          </div>
          <div className="grid cat-grid">
            {cats.map((c) => (
              <Link key={c.id} className="cat-card reveal" href={`/products?category=${c.id}`}>
                <span className="cat-icon">{categoryIcon(c.category_name)}</span>
                <h3>{c.category_name}</h3>
                <p>{c.cnt} product{c.cnt === 1 ? '' : 's'}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container split">
          <div className="split-art reveal"><div className="badge-circle"><span>Emcè</span><small>Dessert</small></div></div>
          <div className="reveal">
            <span className="eyebrow dark">About us</span>
            <h2>About {biz}</h2>
            <p><Nl2br text={setting(s, 'business_description')} /></p>
            <p className="loc">📍 {setting(s, 'business_location')}</p>
            <Link className="btn btn-outline" href="/about">Learn More</Link>
          </div>
        </div>
      </section>

      <section className="section section-green" id="contact">
        <div className="container center">
          <div className="section-head reveal light">
            <span className="eyebrow">Ready to order?</span>
            <h2>Order Through WhatsApp</h2>
            <p>Add your favourites to the cart, then send your order to us on WhatsApp.</p>
          </div>
          <a className="btn btn-wa btn-lg" target="_blank" rel="noopener" href={waGeneral(s)}>Chat on WhatsApp</a>
          <div className="info-row">
            <div><strong>📍 Location</strong><span>{setting(s, 'business_location')}</span></div>
            <div><strong>🕒 Opening hours</strong><span>{setting(s, 'opening_hours')}</span></div>
            <div><strong>🛵 Delivery</strong><span>{setting(s, 'delivery_time')}</span></div>
          </div>
        </div>
      </section>
    </>
  );
}
