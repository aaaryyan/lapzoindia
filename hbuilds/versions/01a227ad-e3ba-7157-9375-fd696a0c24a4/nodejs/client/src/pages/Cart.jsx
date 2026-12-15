import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useFetch } from '../lib/useFetch.js';
import { Empty, PageLoader } from '../components/ui.jsx';
import { Seo } from '../lib/head.jsx';
import { removeFromCart } from '../lib/analytics.js';
import { inr } from '../lib/format.js';

export function OrderSummary({ items, subtotal, shipping }) {
  return (
    <div className="summary">
      <h3>Order summary</h3>
      {items.map((i) => (
        <div className="sum-line" key={i.key}><span>{i.title}{i.variantLabel ? ` (${i.variantLabel})` : ''} × {i.qty}</span><span>{inr(i.price * i.qty)}</span></div>
      ))}
      <hr />
      <div className="sum-line"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
      <div className="sum-line"><span>Shipping</span><span>{shipping === 0 ? 'Free' : inr(shipping)}</span></div>
      <div className="sum-line total"><span>Total</span><span>{inr(subtotal + shipping)}</span></div>
      <small className="muted">Prices include GST.</small>
    </div>
  );
}

export default function Cart() {
  const { items, ready, setQty, remove, subtotal, refresh, hasUnavailable } = useCart();
  const cfg = useFetch('/config');
  const nav = useNavigate();
  useEffect(() => { refresh(); }, [refresh]);
  const shipping = cfg.data?.shippingInr ?? 0;

  if (!ready) return <PageLoader />;
  if (!items.length) return <div className="container section"><Seo title="Your cart | Lapzo India" description="Review the items in your Lapzo India cart." noindex /><Empty title="Your cart is empty" text="Add a few products to get started." to="/catalogue" cta="Browse catalogue" /></div>;

  return (
    <div className="container section">
      <Seo title="Your cart | Lapzo India" description="Review the items in your Lapzo India cart." noindex />
      <h1>Your cart</h1>
      <div className="cart-layout">
        <div className="cart-items">
          {items.map((i) => (
            <div className="cart-row" key={i.key}>
              <Link to={`/product/${i.slug}`}><img src={i.image || '/placeholder.svg'} alt="" /></Link>
              <div className="cart-info">
                <Link to={`/product/${i.slug}`}><strong>{i.title}</strong></Link>
                {i.variantLabel && <span className="variant-tag">{i.variantLabel}</span>}
                <span>{inr(i.price)}</span>
                {i.stock === 0 && <span className="stock out">Out of stock, remove to continue</span>}
              </div>
              <div className="qty">
                <button onClick={() => setQty(i.key, i.qty - 1)} disabled={i.qty <= 1 || i.stock === 0} aria-label="Decrease">−</button>
                <span>{i.qty}</span>
                <button onClick={() => setQty(i.key, i.qty + 1)} disabled={i.qty >= Math.min(10, i.stock)} aria-label="Increase">+</button>
              </div>
              <strong className="line-total">{inr(i.price * i.qty)}</strong>
              <button className="link-btn danger" onClick={() => { removeFromCart(i); remove(i.key); }}>Remove</button>
            </div>
          ))}
        </div>
        <div>
          <OrderSummary items={items} subtotal={subtotal} shipping={shipping} />
          <button className="btn btn-accent btn-lg btn-block" disabled={hasUnavailable} onClick={() => nav('/checkout')}>Proceed to checkout</button>
        </div>
      </div>
    </div>
  );
}
