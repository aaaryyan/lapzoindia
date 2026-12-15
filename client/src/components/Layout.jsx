import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Backdrop3D from './Backdrop3D.jsx';
import CookieConsent from './CookieConsent.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { useFetch } from '../lib/useFetch.js';
import { useSite } from '../lib/site.jsx';
import { pageView } from '../lib/analytics.js';
import { useCart } from '../context/CartContext.jsx';

const Icon = ({ d, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const ICONS = {
  cart: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M21 21l-4.3-4.3M11 18a7 7 0 100-14 7 7 0 000 14z',
};

function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);

  const submit = (e) => {
    e.preventDefault();
    nav(`/catalogue${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
    setQ('');
  };

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link to="/" className="logo" aria-label="Lapzo India home">LAPZO<span>.</span></Link>
        <nav className={`nav-links ${open ? 'open' : ''}`}>
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/catalogue">Catalogue</NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/contact">Contact</NavLink>
          <form className="nav-search" onSubmit={submit} role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" />
            <button aria-label="Search"><Icon d={ICONS.search} size={18} /></button>
          </form>
        </nav>
        <div className="nav-actions">
          <ThemeToggle />
          {user ? (
            <div className="acct">
              <Link to="/account/orders" className="icon-btn" aria-label="My account"><Icon d={ICONS.user} /></Link>
              <button className="link-btn hide-sm" onClick={logout}>Logout</button>
            </div>
          ) : (
            <Link to="/login" className="icon-btn" aria-label="Login"><Icon d={ICONS.user} /></Link>
          )}
          <Link to="/cart" className="icon-btn cart-btn" aria-label={`Cart, ${count} items`}>
            <Icon d={ICONS.cart} />{count > 0 && <b>{count}</b>}
          </Link>
          <button className="icon-btn menu-btn" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            <Icon d={open ? ICONS.close : ICONS.menu} />
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  const site = useSite();
  const cats = useFetch('/categories');
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <div className="logo">LAPZO<span>.</span></div>
          <p>Laptops, laptop motherboards and screens from Nehru Place, New Delhi.</p>
        </div>
        <div>
          <h4>Shop</h4>
          <Link to="/catalogue">All products</Link>
          {cats.data?.categories.map((c) => <Link key={c.id} to={`/category/${c.slug}`}>{c.name}</Link>)}
          <Link to="/cart">Cart</Link>
          <Link to="/account/orders">My orders</Link>
        </div>
        <div>
          <h4>Company</h4>
          <Link to="/about">About us</Link>
          <Link to="/contact">Contact us</Link>
          <Link to="/privacy-policy">Privacy policy</Link>
          {site.gaId && <button type="button" className="link-btn foot-btn" onClick={() => window.dispatchEvent(new Event('lapzo:open-consent'))}>Cookie settings</button>}
          <span>{site.legalName}</span>
          <span>Nehru Place, New Delhi</span>
        </div>
      </div>
      <div className="footer-mark" aria-hidden="true">LAPZO</div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} {site.legalName} All rights reserved.</span>
        <span>Secure online payments by Razorpay</span>
      </div>
    </footer>
  );
}

export default function ShopLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { // analytics page view (after the page has set its title); no-op unless the visitor consented
    const t = setTimeout(() => pageView(pathname, document.title), 600);
    return () => clearTimeout(t);
  }, [pathname]);
  return (
    <>
      <Backdrop3D />
      <Navbar />
      <main className="main"><div className="page" key={pathname}><Outlet /></div></main>
      <Footer />
      <CookieConsent />
    </>
  );
}
