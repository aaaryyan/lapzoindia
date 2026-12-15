import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';
import ProductCard from '../components/ProductCard.jsx';
import Hero3D from '../components/Hero3D.jsx';
import Reveal from '../components/Reveal.jsx';
import { Seo } from '../lib/head.jsx';
import { useSite } from '../lib/site.jsx';
import { organizationJsonLd, websiteJsonLd } from '../lib/seo.js';
import { useTilt } from '../lib/useTilt.js';
import { Spinner } from '../components/ui.jsx';

function CategoryTile({ c }) {
  const ref = useTilt(6);
  return (
    <Link ref={ref} to={`/category/${c.slug}`} className="cat-tile">
      <strong>{c.name}</strong>
      <span>{c.productCount} {c.productCount === 1 ? 'product' : 'products'} →</span>
    </Link>
  );
}

export default function Home() {
  const site = useSite();
  const cats = useFetch('/categories');
  const latest = useFetch('/products?category=laptops&limit=8&sort=newest');
  const brands = useFetch('/brands');

  return (
    <>
      <Seo
        title="Lapzo India | Laptops, Laptop Motherboards & Screens in Nehru Place, New Delhi"
        description="Buy refurbished laptops, laptop motherboards and replacement laptop screens online from Lapzo India, Nehru Place, New Delhi. Secure payment with Razorpay."
        path="/" jsonLd={[organizationJsonLd(site), websiteJsonLd(site)]}
      />
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">Nehru Place &middot; New Delhi</span>
            <h1>Laptops, motherboards <em>&amp; screens.</em></h1>
            <p className="lead">Browse the range, pay securely online, and get it delivered.</p>
            <div className="hero-cta">
              <Link className="btn btn-lg" to="/catalogue">Shop the catalogue</Link>
              <Link className="btn btn-ghost btn-lg" to="/about">About us</Link>
            </div>
          </div>
          <Hero3D />
        </div>
        <div className="scroll-cue" aria-hidden="true"><span /></div>
      </section>

      {brands.data?.brands.length > 0 && (
        <section className="brand-strip" aria-label="Brands">
          <div className="container">
            {brands.data.brands.map((b, i) => (
              <Fragment key={b}>{i > 0 && <i className="dot" />}<Link className="brand" to={`/catalogue?brand=${encodeURIComponent(b)}`}>{b}</Link></Fragment>
            ))}
          </div>
        </section>
      )}

      <section className="container section">
        <Reveal className="section-head"><div><span className="eyebrow">Collections</span><h2>Shop by category</h2></div></Reveal>
        {cats.loading ? <Spinner /> : (
          <Reveal className="cat-grid" delay={120}>
            {cats.data?.categories.map((c) => <CategoryTile key={c.id} c={c} />)}
          </Reveal>
        )}
      </section>

      <section className="container section">
        <Reveal className="section-head">
          <div><span className="eyebrow">Featured</span><h2>Refurbished laptops</h2></div>
          <Link to="/category/laptops" className="link">View all laptops →</Link>
        </Reveal>
        {latest.loading ? <Spinner /> : (
          <div className="grid">{latest.data?.products.map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}</div>
        )}
      </section>

      <section className="perks">
        <Reveal className="container perks-grid">
          <div><strong>Secure payments</strong><span>Pay online through Razorpay: UPI, cards and net banking.</span></div>
          <div><strong>Order tracking</strong><span>Follow your order status from your <Link className="link" to="/account/orders">account</Link>.</span></div>
          <div><strong>Visit or contact us</strong><span>Based in Nehru Place, New Delhi. <Link className="link" to="/contact">Send us a message</Link>.</span></div>
        </Reveal>
      </section>
    </>
  );
}
