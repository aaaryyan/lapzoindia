import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch.js';
import { api, errorMessage } from '../../api/client.js';
import { ErrorBox, PageLoader } from '../../components/ui.jsx';
import { inr } from '../../lib/format.js';

function StockCell({ p, onSaved, onError }) {
  const [v, setV] = useState(String(p.stock));
  const dirty = Number(v) !== p.stock;
  const save = async () => {
    try { await api.patch(`/admin/products/${p.id}/stock`, { stock: parseInt(v, 10) }); onSaved(); }
    catch (e) { onError(errorMessage(e)); }
  };
  return (
    <span className="stock-edit">
      <input type="number" min="0" value={v} onChange={(e) => setV(e.target.value)} aria-label={`Stock for ${p.title}`} />
      {dirty && <button className="btn btn-sm" onClick={save}>Save</button>}
    </span>
  );
}

export default function AdminProducts() {
  const { data, loading, error, reload } = useFetch('/admin/products');
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const PER = 50;

  const del = async (p) => {
    if (!window.confirm(`Delete "${p.title}"? Past orders keep their own copy of the details.`)) return;
    try { await api.del(`/admin/products/${p.id}`); reload(); } catch (e) { setErr(errorMessage(e)); }
  };
  if (loading) return <PageLoader />;
  const matches = (data?.products || []).filter((p) => `${p.title} ${p.brand || ''} ${p.model || ''}`.toLowerCase().includes(filter.toLowerCase()));
  const pages = Math.max(1, Math.ceil(matches.length / PER));
  const cur = Math.min(page, pages);
  const list = matches.slice((cur - 1) * PER, cur * PER);
  return (
    <>
      <div className="section-head"><h1>Products</h1><Link className="btn" to="/admin/products/new">+ Add product</Link></div>
      <ErrorBox>{error ? 'Could not load products.' : err}</ErrorBox>
      <div className="toolbar"><input placeholder="Filter products" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} /></div>
      <div className="table-wrap"><table className="table">
        <thead><tr><th /><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr></thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id}>
              <td><img className="thumb" src={p.images[0]?.url || '/placeholder.svg'} alt="" /></td>
              <td><strong>{p.title}</strong><div className="muted small">{[p.brand, p.model].filter(Boolean).join(' · ')}</div></td>
              <td>{p.category?.name || '-'}</td><td>{p.price > 0 ? <>{p.variants.length > 1 ? 'From ' : ''}{inr(p.price)}</> : <span className="muted">Not set</span>}</td>
              <td>{p.variants.length ? <span>{p.stock} <small className="muted">in {p.variants.length} option{p.variants.length === 1 ? '' : 's'}</small></span> : <StockCell key={p.stock} p={p} onSaved={reload} onError={setErr} />}</td>
              <td>{p.isActive ? 'Active' : 'Hidden'}</td>
              <td className="actions"><Link className="link" to={`/admin/products/${p.id}`}>Edit</Link><button className="link-btn danger" onClick={() => del(p)}>Delete</button></td>
            </tr>
          ))}
          {list.length === 0 && <tr><td colSpan="7" className="muted">No products.</td></tr>}
        </tbody>
      </table></div>
      {matches.length > PER && (
        <div className="pager">
          <button className="btn btn-ghost btn-sm" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>← Previous</button>
          <span>{(cur - 1) * PER + 1}–{Math.min(cur * PER, matches.length)} of {matches.length}</span>
          <button className="btn btn-ghost btn-sm" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next →</button>
        </div>
      )}
    </>
  );
}
