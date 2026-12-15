import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useFetch } from '../lib/useFetch.js';
import { api, errorMessage } from '../api/client.js';
import { payForOrder } from '../lib/razorpay.js';
import { ErrorBox, Field, Notice, PageLoader } from '../components/ui.jsx';
import { Seo } from '../lib/head.jsx';
import { beginCheckout } from '../lib/analytics.js';
import { OrderSummary } from './Cart.jsx';

export default function Checkout() {
  const { user } = useAuth();
  const { items, ready, subtotal, clear, refresh, hasUnavailable } = useCart();
  const cfg = useFetch('/config');
  const nav = useNavigate();
  const [f, setF] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', line1: '', line2: '', city: '', state: '', pincode: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // Same key = same order. A new key is only issued when the cart or details change, so
  // double-clicks and re-opened payment popups never create duplicate orders.
  const key = useRef(crypto.randomUUID());
  const sig = JSON.stringify([items.map((i) => [i.key, i.qty]), f]);
  const lastSig = useRef(sig);
  if (lastSig.current !== sig) { lastSig.current = sig; key.current = crypto.randomUUID(); }

  useEffect(() => { refresh(); }, [refresh]);
  const began = useRef(false);
  useEffect(() => { if (ready && items.length && !began.current) { began.current = true; beginCheckout(items, subtotal); } }, [ready, items, subtotal]);
  const shipping = cfg.data?.shippingInr ?? 0;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (!ready) return <PageLoader />;
  if (!items.length) {
    return <div className="container section"><Seo title="Checkout | Lapzo India" description="Secure checkout for your Lapzo India order." noindex /><p>Your cart is empty. <Link className="link" to="/catalogue">Browse the catalogue</Link></p></div>;
  }

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = await api.post('/orders/checkout', {
        idempotencyKey: key.current,
        items: items.map((i) => ({ productId: i.productId, ...(i.variantId ? { variantId: i.variantId } : {}), quantity: i.qty })),
        customer: { name: f.name, email: f.email, phone: f.phone },
        address: { line1: f.line1, line2: f.line2, city: f.city, state: f.state, pincode: f.pincode },
      });
      await payForOrder({
        payload, user: { name: f.name, email: f.email, phone: f.phone },
        onVerified: (order) => { clear(); nav(`/account/orders/${order.id}?paid=1`); },
        onDismiss: () => { setBusy(false); setNotice('Payment window closed. Your items are held for 30 minutes. Press Pay to try again, or finish later from My Orders.'); },
        onError: (msg) => { setBusy(false); setError(msg); },
      });
    } catch (err) {
      setBusy(false);
      setError(errorMessage(err));
      if (err.status === 409) refresh();
    }
  };

  return (
    <div className="container section">
      <Seo title="Checkout | Lapzo India" description="Secure checkout for your Lapzo India order." noindex />
      <h1>Checkout</h1>
      <form className="checkout-layout" onSubmit={submit}>
        <div className="form-card">
          <h3>Contact details</h3>
          <div className="form-grid">
            <Field label="Full name"><input required minLength={2} value={f.name} onChange={set('name')} autoComplete="name" /></Field>
            <Field label="Phone"><input required type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" /></Field>
            <Field label="Email"><input required type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
          </div>
          <h3>Delivery address</h3>
          <div className="form-grid">
            <Field label="Address line 1"><input required minLength={3} value={f.line1} onChange={set('line1')} autoComplete="address-line1" /></Field>
            <Field label="Address line 2 (optional)"><input value={f.line2} onChange={set('line2')} autoComplete="address-line2" /></Field>
            <Field label="City"><input required value={f.city} onChange={set('city')} autoComplete="address-level2" /></Field>
            <Field label="State"><input required value={f.state} onChange={set('state')} autoComplete="address-level1" /></Field>
            <Field label="PIN code"><input required pattern="[1-9][0-9]{5}" title="6-digit PIN code" inputMode="numeric" maxLength={6} value={f.pincode} onChange={set('pincode')} autoComplete="postal-code" /></Field>
          </div>
        </div>
        <div>
          <OrderSummary items={items} subtotal={subtotal} shipping={shipping} />
          <ErrorBox>{error}</ErrorBox>
          <Notice>{notice}</Notice>
          <button className="btn btn-accent btn-lg btn-block" disabled={busy || hasUnavailable}>{busy ? 'Processing…' : 'Pay securely with Razorpay'}</button>
          <p className="muted small center">Online payment only. Cash on Delivery is not available. Card details are entered on Razorpay and never touch our servers.</p>
        </div>
      </form>
    </div>
  );
}
