import { useState } from 'react';
import { useFetch } from '../../lib/useFetch.js';
import { api, errorMessage } from '../../api/client.js';
import { ErrorBox, PageLoader } from '../../components/ui.jsx';

export function AdminCategories() {
  const { data, loading, reload } = useFetch('/admin/categories');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const run = async (fn) => { setErr(''); try { await fn(); reload(); } catch (e) { setErr(errorMessage(e)); } };

  const add = (e) => { e.preventDefault(); run(async () => { await api.post('/admin/categories', { name }); setName(''); }); };
  const rename = (c) => { const n = window.prompt('New category name', c.name); if (n && n.trim() !== c.name) run(() => api.put(`/admin/categories/${c.id}`, { name: n.trim() })); };
  const del = (c) => { if (window.confirm(`Delete "${c.name}"? Its ${c.productCount} product(s) become uncategorised.`)) run(() => api.del(`/admin/categories/${c.id}`)); };

  if (loading) return <PageLoader />;
  return (
    <>
      <h1>Categories</h1>
      <ErrorBox>{err}</ErrorBox>
      <form className="toolbar" onSubmit={add}>
        <input required minLength={2} placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn">Add category</button>
      </form>
      <table className="table"><thead><tr><th>Name</th><th>Products</th><th /></tr></thead>
        <tbody>{data?.categories.map((c) => (
          <tr key={c.id}><td>{c.name}</td><td>{c.productCount}</td>
            <td className="actions"><button className="link-btn" onClick={() => rename(c)}>Rename</button><button className="link-btn danger" onClick={() => del(c)}>Delete</button></td></tr>
        ))}</tbody></table>
    </>
  );
}

export function AdminCustomers() {
  const { data, loading, error } = useFetch('/admin/customers');
  if (loading) return <PageLoader />;
  return (
    <>
      <h1>Customers</h1>
      <ErrorBox>{error && 'Could not load customers.'}</ErrorBox>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Paid orders</th><th>Total spent</th></tr></thead>
        <tbody>
          {data?.customers.map((c) => (
            <tr key={c.id}><td>{c.name}</td><td>{c.email}</td><td>{c.phone}</td>
              <td>{new Date(c.joinedAt).toLocaleDateString('en-IN')}</td><td>{c.paidOrders}</td>
              <td>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(c.totalSpent)}</td></tr>
          ))}
          {data?.customers.length === 0 && <tr><td colSpan="6" className="muted">No customers yet.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
