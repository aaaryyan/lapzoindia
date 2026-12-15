import { Link } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch.js';
import { ErrorBox, PageLoader } from '../../components/ui.jsx';
import { inr } from '../../lib/format.js';

export default function Dashboard() {
  const { data, loading, error } = useFetch('/admin/stats');
  if (loading) return <PageLoader />;
  if (error) return <ErrorBox>Could not load dashboard.</ErrorBox>;
  const s = data;
  const cards = [
    ['Revenue (paid)', inr(s.revenue)], ['Paid orders', s.paidOrders], ['To fulfil', s.toFulfil],
    ['Needs review', s.needsReview], ['Customers', s.customers], ['Active products', s.products],
  ];
  return (
    <>
      <h1>Dashboard</h1>
      <div className="stat-grid">{cards.map(([l, v]) => <div className="stat" key={l}><span>{l}</span><strong>{v}</strong></div>)}</div>
      {s.newMessages > 0 && <div className="alert alert-info">{s.newMessages} new contact message{s.newMessages === 1 ? '' : 's'}. <Link to="/admin/messages" className="link">Read them</Link>.</div>}
      {s.needsReview > 0 && <div className="alert alert-error">{s.needsReview} order(s) were paid after stock ran out. Open <Link to="/admin/orders?status=needs_review" className="link">Orders</Link> to resolve or refund them.</div>}
      <h2>Low stock</h2>
      {s.lowStock.length === 0 ? <p className="muted">Nothing running low.</p> : (
        <table className="table"><thead><tr><th>Product</th><th>Stock</th><th /></tr></thead>
          <tbody>{s.lowStock.map((p) => <tr key={p.id}><td>{p.title}</td><td>{p.stock}</td><td><Link className="link" to={`/admin/products/${p.id}`}>Edit</Link></td></tr>)}</tbody></table>
      )}
    </>
  );
}
