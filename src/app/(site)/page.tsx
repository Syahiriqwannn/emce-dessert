import Link from 'next/link';
import AnimatedText from '@/components/site/AnimatedText';
import ProductCard from '@/components/site/ProductCard';
import Nl2br from '@/components/Nl2br';
import { getCategoriesWithCounts, getFeaturedProducts, getSettings } from '@/lib/data';
import { categoryIcon, setting, waGeneral } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export const dynamic = 'force-dynamic';

/** Homepage: hero, featured products, categories, about, contact. */
export default async function HomePage() {
  const [s, featured, cats, { lang, t }] = await Promise.all([
    getSettings(),
    getFeaturedProducts(),
    getCategoriesWithCounts(),
    getT(),
  ]);
  const biz = setting(s, 'business_name', 'EMCÈ DESSERT');

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <span className="eyebrow">{setting(s, 'tagline', 'TASTE & SHARE')}</span>
          <h1><AnimatedText text={t.home.heroTitle} delay={150} /></h1>
          <p>{t.home.heroText}</p>
          <Link className="btn btn-cream btn-lg" href="/products">{t.home.explore}</Link>
        </div>
      </section>

      <section className="section" id="featured-products">
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow dark">{t.home.favEyebrow}</span>
            <h2>{t.home.featured}</h2>
          </div>
          <div className="grid products-grid">
            {featured.map((p) => <ProductCard key={p.id} p={p} lang={lang} />)}
          </div>
          <div className="center mt">
            <Link className="btn btn-primary btn-lg" href="/products">{t.home.viewAll} →</Link>
          </div>
        </div>
      </section>

      <section className="section section-beige" id="categories">
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow dark">{t.home.browseEyebrow}</span>
            <h2>{t.home.categories}</h2>
          </div>
          <div className="grid cat-grid">
            {cats.map((c) => (
              <Link key={c.id} className="cat-card reveal" href={`/products?category=${c.id}`}>
                <span className="cat-icon">{categoryIcon(c.category_name)}</span>
                <h3>{c.category_name}</h3>
                <p>{t.home.productCount(c.cnt)}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="about-us">
        <div className="container split">
          <div className="split-art reveal"><div className="badge-circle"><span>Emcè</span><small>Dessert</small></div></div>
          <div className="reveal">
            <span className="eyebrow dark">{t.home.aboutEyebrow}</span>
            <h2>{t.home.aboutTitle(biz)}</h2>
            <p><Nl2br text={setting(s, 'business_description')} /></p>
            <p className="loc">📍 {setting(s, 'business_location')}</p>
            <Link className="btn btn-outline" href="/about">{t.home.learnMore}</Link>
          </div>
        </div>
      </section>

      <section className="section section-green" id="contact">
        <div className="container center">
          <div className="section-head reveal light">
            <span className="eyebrow">{t.home.readyEyebrow}</span>
            <h2>{t.home.orderTitle}</h2>
            <p>{t.home.orderText}</p>
          </div>
          <a className="btn btn-wa btn-lg" target="_blank" rel="noopener" href={waGeneral(s)}>{t.home.chatWa}</a>
          <div className="info-row">
            <div><strong>📍 {t.home.location}</strong><span>{setting(s, 'business_location')}</span></div>
            <div><strong>🕒 {t.home.hours}</strong><span>{setting(s, 'opening_hours')}</span></div>
            <div><strong>🛵 {t.home.delivery}</strong><span>{setting(s, 'delivery_time')}</span></div>
          </div>
        </div>
      </section>
    </>
  );
}
