import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch.js';
import { api, errorMessage } from '../../api/client.js';
import { Badge, ErrorBox, Notice, PageLoader } from '../../components/ui.jsx';
import { STATUS_LABEL, dateTime, inr } from '../../lib/format.js';

const STATUSES = ['pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'needs_review'];

export function AdminOrders() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const { data, loading, error } = useFetch(`/admin/orders?${sp.toString()}`);
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n); };
  return (
    <>
      <h1>Orders</h1>
      <div className="toolbar">
        <form onSubmit={(e) => { e.preventDefault(); set('q', q.trim()); }}>
          <input placeholder="Search name, email, phone, order no." value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select value={sp.get('status') || ''} onChange={(e) => set('status', e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select value={sp.get('paymentStatus') || ''} onChange={(e) => set('paymentStatus', e.target.value)}>
          <option value="">All payments</option>
          {['pending', 'paid', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </div>
      <ErrorBox>{error && 'Could not load orders.'}</ErrorBox>
      {loading ? <PageLoader /> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th><th>Payment</th></tr></thead>
          <tbody>
            {data?.orders.map((o) => (
              <tr key={o.id}>
                <td><Link className="link" to={`/admin/orders/${o.id}`}>{o.orderNo}</Link></td>
                <td>{o.customer.name}<div className="muted small">{o.customer.phone}</div></td>
                <td>{dateTime(o.createdAt)}</td><td>{inr(o.total)}</td>
                <td><Badge value={o.status} /></td><td><Badge value={o.paymentStatus} /></td>
              </tr>
            ))}
            {data?.orders.length === 0 && <tr><td colSpan="6" className="muted">No orders found.</td></tr>}
          </tbody>
        </table></div>
      )}
    </>
  );
}

export function AdminOrderDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/admin/orders/${id}`);
  const [status, setStatus] = useState(null);
  const [note, setNote] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  if (loading) return <PageLoader />;
  if (error) return <ErrorBox>Order not found.</ErrorBox>;
  const { order: o, payments } = data;
  const curStatus = status ?? o.status;
  const curNote = note ?? o.adminNote ?? '';

  const save = async (body) => {
    setMsg(''); setErr('');
    try { await api.patch(`/admin/orders/${o.id}`, body); setStatus(null); setNote(null); setMsg('Saved.'); reload(); }
    catch (e) { setErr(errorMessage(e)); }
  };
  const refund = () => {
    if (window.confirm('Mark as refunded? Issue the actual refund from the Razorpay dashboard first. This only updates the record here.')) save({ paymentStatus: 'refunded' });
  };

  return (
    <>
      <p><Link className="link" to="/admin/orders">← Orders</Link></p>
      <h1>Order {o.orderNo}</h1>
      <div className="badges"><Badge value={o.status} /><Badge value={o.paymentStatus} /></div>
      <ErrorBox>{err}</ErrorBox><Notice>{msg}</Notice>
      <div className="two-col">
        <div className="panel">
          <h3>Customer</h3>
          <p>{o.customer.name}<br />{o.customer.email}<br />{o.customer.phone}</p>
          <h3>Delivery address</h3>
          <p>{o.address.line1}{o.address.line2 && `, ${o.address.line2}`}<br />{o.address.city}, {o.address.state} {o.address.pincode}</p>
          <h3>Payment</h3>
          <p className="small">Razorpay order: {o.razorpayOrderId || '-'}<br />Payment ID: {o.razorpayPaymentId || '-'}<br />Paid at: {dateTime(o.paidAt)}</p>
          {payments.length > 0 && <table className="table small"><thead><tr><th>Payment</th><th>Status</th><th>Source</th></tr></thead>
            <tbody>{payments.map((p) => <tr key={p.razorpay_payment_id}><td>{p.razorpay_payment_id}</td><td>{p.status}</td><td>{p.source}</td></tr>)}</tbody></table>}
        </div>
        <div className="panel">
          <h3>Items</h3>
          {o.items.map((i, n) => <div className="sum-line" key={n}><span>{i.title}{i.variant ? ` (${i.variant})` : ''} × {i.quantity}</span><span>{inr(i.price * i.quantity)}</span></div>)}
          <hr />
          <div className="sum-line"><span>Shipping</span><span>{inr(o.shipping)}</span></div>
          <div className="sum-line total"><span>Total</span><span>{inr(o.total)}</span></div>
          <h3>Update order</h3>
          <label className="field"><span>Order status</span>
            <select value={curStatus} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </label>
          <label className="field"><span>Internal note (e.g. courier / tracking no.)</span>
            <textarea rows="2" maxLength={500} value={curNote} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn" onClick={() => save({ status: curStatus, adminNote: curNote })}>Save changes</button>
          {o.paymentStatus === 'paid' && <button className="btn btn-ghost" onClick={refund}>Mark refunded</button>}
          <p className="muted small">Payment status can only become "Paid" through Razorpay verification, never by hand.</p>
        </div>
      </div>
    </>
  );
}
