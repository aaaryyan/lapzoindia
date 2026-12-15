import { Link } from 'react-router-dom';
import { Seo } from '../lib/head.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { useFetch } from '../lib/useFetch.js';

const crumbs = [{ name: 'Home', path: '/' }, { name: 'About us', path: '/about' }];

export default function About() {
  const cats = useFetch('/categories');
  return (
    <div className="container section narrow">
      <Seo
        title="About Lapzo India | SPS Laptop Parts Pvt. Ltd., Nehru Place, New Delhi"
        description="Lapzo India is run by SPS Laptop Parts Pvt. Ltd. from Nehru Place, New Delhi. We sell laptops, laptop motherboards and laptop screens with secure online payment."
        path="/about" crumbs={crumbs}
      />
      <Breadcrumbs crumbs={crumbs} />
      <span className="eyebrow">About us</span>
      <h1>Lapzo India</h1>
      <p className="lead-dark">
        Lapzo India is operated by SPS Laptop Parts Pvt. Ltd. from Nehru Place, New Delhi. We sell laptops,
        laptop motherboards and laptop screens to customers across India.
      </p>
      <h2>What we sell</h2>
      <ul className="plain-list">
        <li><strong><Link className="link" to="/category/laptops">Laptops</Link></strong> for work, study and everyday use.</li>
        <li><strong><Link className="link" to="/category/motherboards">Laptop motherboards</Link></strong> matched to specific models.</li>
        <li><strong><Link className="link" to="/category/screens">Laptop screens</Link></strong> with the right size and connector for your machine.</li>
      </ul>
      <h2>How ordering works</h2>
      <p>
        Create an account, add products to your cart and pay online with Razorpay. We do not offer Cash on
        Delivery. After payment you can follow your order status from your account.
      </p>
      <h2>Visit or contact</h2>
      <p>SPS Laptop Parts Pvt. Ltd., Nehru Place, New Delhi. Questions about a product or an order? <Link className="link" to="/contact">Contact us</Link>.</p>
      <p>Read how we handle your information in our <Link className="link" to="/privacy-policy">Privacy Policy</Link>.</p>
      <Link className="btn" to="/catalogue">Browse the catalogue</Link>
      {cats.data?.categories.length > 0 && <p className="muted small" style={{ marginTop: '1.5rem' }}>Popular: {cats.data.categories.map((c, i) => <span key={c.id}>{i > 0 && ' · '}<Link className="link" to={`/category/${c.slug}`}>{c.name}</Link></span>)}</p>}
    </div>
  );
}
