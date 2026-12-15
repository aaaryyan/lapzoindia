import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Seo } from '../lib/head.jsx';
import { useFetch } from '../lib/useFetch.js';

export default function NotFound() {
  const cats = useFetch('/categories');
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <div className="container section narrow notfound">
      <Seo title="Page not found | Lapzo India" description="The page you are looking for does not exist or has moved. Browse laptops, laptop motherboards and screens from Lapzo India." noindex />
      <span className="eyebrow">Error 404</span>
      <h1>Page not found</h1>
      <p className="lead-dark">The page you are looking for does not exist or may have moved. Try one of these instead:</p>
      <form className="nf-search" role="search" onSubmit={(e) => { e.preventDefault(); nav(`/catalogue?q=${encodeURIComponent(q.trim())}`); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for a laptop, motherboard or screen" aria-label="Search products" />
        <button className="btn">Search</button>
      </form>
      <ul className="nf-links">
        <li><Link className="link" to="/">Home</Link></li>
        <li><Link className="link" to="/catalogue">All products</Link></li>
        {cats.data?.categories.map((c) => <li key={c.id}><Link className="link" to={`/category/${c.slug}`}>{c.name}</Link></li>)}
        <li><Link className="link" to="/about">About us</Link></li>
        <li><Link className="link" to="/contact">Contact us</Link></li>
      </ul>
    </div>
  );
}
