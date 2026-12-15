import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';
import { useCart } from '../context/CartContext.jsx';
import ImageCarousel from '../components/ImageCarousel.jsx';
import { Empty, PageLoader } from '../components/ui.jsx';
import { inr, orderSpecs } from '../lib/format.js';

// Option groups a customer can choose between (only shown when the model has more than one value)
const OPTS = [['cpu', 'Processor'], ['ram', 'RAM'], ['storage', 'Storage']];
const optValue = (v, key) => v.options?.[key] ?? (key === 'cpu' ? 'Standard' : 'Not specified');
const size = (s) => { const m = String(s).match(/([\d.]+)\s*(TB|GB)/i); return m ? parseFloat(m[1]) * (m[2].toUpperCase() === 'TB' ? 1000 : 1) : 0; };
const cpuRank = (s) => { const m = String(s).match(/(Core i|Ryzen )(\d)/); return m ? [m[1] === 'Core i' ? 0 : 1, Number(m[2])] : [2, 0]; };
const compare = (key) => (a, b) => {
  if (key === 'cpu') { const x = cpuRank(a); const y = cpuRank(b); return x[0] - y[0] || x[1] - y[1]; }
  return size(a) - size(b);
};

export default function ProductDetails() {
  const { slug } = useParams();
  const { data, loading, error } = useFetch(`/products/${slug}`);
  const { add } = useCart();
  const nav = useNavigate();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [selId, setSelId] = useState(null);

  useEffect(() => { setSelId(null); setQty(1); }, [slug]);

  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><Empty title="Product not found" text="It may have been removed." to="/catalogue" cta="Back to catalogue" /></div>;

  const base = data.product;
  const variants = data.family?.variants || [];
  const chosen = variants.find((v) => v.id === (selId ?? base.id));
  const p = chosen ? { ...base, ...chosen } : base;
  const priced = Number(p.price) > 0;
  const max = Math.min(10, p.stock);
  const specs = orderSpecs(p.specs);
  const images = p.images?.length ? p.images : (variants.find((v) => v.images?.length)?.images || []);

  const groups = variants.length
    ? OPTS.map(([key, label]) => ({ key, label, values: [...new Set(variants.map((v) => optValue(v, key)))].sort(compare(key)) }))
        .filter((g) => g.values.length > 1)
    : [];

  // Choosing a value picks the variant that has it and matches as many of the other current choices as possible
  const pick = (key, value) => {
    const want = { ...Object.fromEntries(OPTS.map(([k]) => [k, optValue(p, k)])), [key]: value };
    const score = (v) => OPTS.reduce((n, [k]) => n + (optValue(v, k) === want[k] ? 1 : 0), 0);
    const best = variants.filter((v) => optValue(v, key) === value)
      .sort((a, b) => score(b) - score(a) || (Number(b.price) > 0) - (Number(a.price) > 0) || (b.inStock - a.inStock) || (a.price - b.price))[0];
    if (!best) return;
    setSelId(best.id); setQty(1); setAdded(false);
    try { window.history.replaceState(window.history.state, '', `/product/${best.slug}`); } catch { /* URL update is optional */ }
  };
  // Is the variant that matches this value (with the other current choices) sold out?
  const soldOut = (key, value) => {
    const exact = variants.find((v) => OPTS.every(([k]) => (k === key ? optValue(v, k) === value : optValue(v, k) === optValue(p, k))));
    return !!exact && Number(exact.price) > 0 && !exact.inStock;
  };

  const addToCart = () => { add(p, qty); setAdded(true); setTimeout(() => setAdded(false), 2000); };
  const buyNow = () => { add(p, qty); nav('/checkout'); };

  return (
    <div className="container section">
      <p className="crumbs"><Link to="/catalogue">Catalogue</Link>{p.category && <> / <Link to={`/catalogue?category=${p.category.slug}`}>{p.category.name}</Link></>}</p>
      <div className="pd">
        <ImageCarousel key={p.id} images={images} alt={p.title} />
        <div className="pd-info">
          <h1>{data.family ? data.family.title : p.title}</h1>
          {(p.brand || p.model) && <p className="muted">{[p.brand, p.model].filter(Boolean).join(' · ')}</p>}

          {groups.map((g) => (
            <div key={g.key} style={{ margin: '1rem 0' }}>
              <div className="small" style={{ fontWeight: 700, marginBottom: '.4rem' }}>{g.label}</div>
              <div className="chips" role="radiogroup" aria-label={g.label}>
                {g.values.map((val) => {
                  const on = optValue(p, g.key) === val;
                  const out = soldOut(g.key, val);
                  return (
                    <button key={val} type="button" role="radio" aria-checked={on}
                      className={`chip${on ? ' on' : ''}`} style={out ? { opacity: 0.6 } : undefined}
                      onClick={() => pick(g.key, val)}>
                      {val}{out ? ' · out of stock' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pd-price">{priced ? <>{inr(p.price)}<small>Inclusive of GST</small></> : 'Price on request'}</div>
          {priced
            ? <p className={p.inStock ? 'stock in' : 'stock out'}>{p.inStock ? (p.stock <= 3 ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}</p>
            : <p className="muted">This item is not priced online yet. Please contact us for the price and availability.</p>}

          {priced && p.inStock && (
            <div className="buy">
              <div className="qty" aria-label="Quantity">
                <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease">−</button>
                <span>{qty}</span>
                <button type="button" onClick={() => setQty(Math.min(max, qty + 1))} aria-label="Increase">+</button>
              </div>
              <button className="btn btn-accent btn-lg" onClick={addToCart}>{added ? 'Added ✓' : 'Add to cart'}</button>
              <button className="btn btn-lg" onClick={buyNow}>Buy now</button>
            </div>
          )}
          <p className="muted small">Online payment only (UPI, cards, net banking). Cash on Delivery is not available.</p>

          {p.description && (<><h2>Description</h2><p className="prewrap">{p.description}</p></>)}
          {specs.length > 0 && (
            <>
              <h2>Specifications</h2>
              <table className="specs"><tbody>{specs.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
