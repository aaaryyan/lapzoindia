import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../lib/useFetch.js';
import { api, errorMessage } from '../api/client.js';
import { payForOrder } from '../lib/razorpay.js';
import { Badge, Empty, ErrorBox, Notice, PageLoader } from '../components/ui.jsx';
import { dateTime, inr } from '../lib/format.js';
import { Seo } from '../lib/head.jsx';
import { purchase } from '../lib/analytics.js';

function PayNow({ order, onDone }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pay = async () => {
    setBusy(true); setError('');
    try {
      const payload = await api.get(`/orders/${order.id}/pay`);
      await payForOrder({ payload, user, onVerified: () => onDone(), onDismiss: () => setBusy(false), onError: (m) => { setBusy(false); setError(m); } });
    } catch (e) { setBusy(false); setError(errorMessage(e)); onDone(); }
  };
  return (
    <div>
      <ErrorBox>{error}</ErrorBox>
      <button className="btn btn-accent" onClick={pay} disabled={busy}>{busy ? 'Opening…' : 'Pay now'}</button>
      <small className="muted"> Unpaid orders are released after 30 minutes.</small>
    </div>
  );
}

const Items = ({ items }) => (
  <div className="order-items">
    {items.map((i, n) => (
      <div className="order-item" key={n}>
        <img src={i.image || '/placeholder.svg'} alt="" />
        <span>{i.title}{i.variant && <small className="muted"> · {i.variant}</small>} × {i.quantity}</span>
        <span>{inr(i.price * i.quantity)}</span>
      </div>
    ))}
  </div>
);

export function OrderList() {
  const { data, loading, error, reload } = useFetch('/orders/mine');
  if (loading) return <PageLoader />;
  return (
    <div className="container section narrow">
      <Seo title="My orders | Lapzo India" description="View and track your Lapzo India orders." noindex />
      <h1>My orders</h1>
      <ErrorBox>{error && 'Could not load your orders.'}</ErrorBox>
      {data?.orders.length === 0 && <Empty title="No orders yet" text="Your orders will appear here." to="/catalogue" cta="Start shopping" />}
      {data?.orders.map((o) => (
        <div className="order-card" key={o.id}>
          <div className="order-head">
            <div><Link className="link" to={`/account/orders/${o.id}`}><strong>{o.orderNo}</strong></Link><div className="muted small">{dateTime(o.createdAt)}</div></div>
            <div className="badges"><Badge value={o.status} /><Badge value={o.paymentStatus} /></div>
          </div>
          <Items items={o.items} />
          <div className="order-foot"><strong>Total {inr(o.total)}</strong>{o.razorpayOrderId && <PayNow order={o} onDone={reload} />}</div>
        </div>
      ))}
    </div>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { data, loading, error, reload } = useFetch(`/orders/${id}`);
  const fresh = data?.order;
  useEffect(() => { if (fresh && sp.get('paid')) purchase(fresh); }, [fresh?.id, fresh?.paymentStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  if (loading) return <PageLoader />;
  if (error) return <div className="container section"><Empty title="Order not found" to="/account/orders" cta="My orders" /></div>;
  const o = data.order;
  return (
    <div className="container section narrow">
      <Seo title={`Order ${o.orderNo} | Lapzo India`} description="Your Lapzo India order details." noindex />
      {sp.get('paid') && o.paymentStatus === 'paid' && <Notice>Thank you! Your payment was received and your order is confirmed.</Notice>}
      <h1>Order {o.orderNo}</h1>
      <div className="badges"><Badge value={o.status} /><Badge value={o.paymentStatus} /></div>
      <p className="muted">Placed {dateTime(o.createdAt)}{o.paidAt && ` · Paid ${dateTime(o.paidAt)}`}</p>
      <div className="order-card"><Items items={o.items} />
        <div className="sum-line"><span>Subtotal</span><span>{inr(o.subtotal)}</span></div>
        <div className="sum-line"><span>Shipping</span><span>{o.shipping === 0 ? 'Free' : inr(o.shipping)}</span></div>
        <div className="sum-line total"><span>Total</span><span>{inr(o.total)}</span></div>
      </div>
      <div className="order-card">
        <h3>Delivery address</h3>
        <p>{o.customer.name} · {o.customer.phone}<br />{o.address.line1}{o.address.line2 && `, ${o.address.line2}`}<br />{o.address.city}, {o.address.state} {o.address.pincode}</p>
      </div>
      {o.razorpayOrderId && <PayNow order={o} onDone={reload} />}
      <p><Link className="link" to="/account/orders">← All orders</Link></p>
    </div>
  );
}
