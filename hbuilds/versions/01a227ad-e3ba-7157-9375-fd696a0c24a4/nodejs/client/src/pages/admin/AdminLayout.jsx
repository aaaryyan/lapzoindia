import { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import { PageLoader } from '../../components/ui.jsx';
import { Seo } from '../../lib/head.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';

const AdminCtx = createContext(null);
export const useAdmin = () => useContext(AdminCtx);

// Separate admin session (own cookie); a customer login can never open these pages.
export default function AdminLayout() {
  const [state, setState] = useState({ loading: true, user: null });
  const nav = useNavigate();

  useEffect(() => {
    api.get('/admin/me').then((d) => setState({ loading: false, user: d.user })).catch(() => setState({ loading: false, user: null }));
  }, []);

  if (state.loading) return <PageLoader />;
  if (!state.user) return <Navigate to="/admin/login" replace />;

  const logout = async () => { await api.post('/admin/logout').catch(() => {}); nav('/admin/login', { replace: true }); };
  return (
    <AdminCtx.Provider value={state.user}>
      <Seo title="Admin | Lapzo India" description="Lapzo India store administration." noindex />
      <div className="admin">
        <aside className="admin-side">
          <div className="logo">LAPZO<span>.</span> <small>Admin</small></div>
          <nav>
            <NavLink to="/admin" end>Dashboard</NavLink>
            <NavLink to="/admin/orders">Orders</NavLink>
            <NavLink to="/admin/products">Products</NavLink>
            <NavLink to="/admin/messages">Messages</NavLink>
            <NavLink to="/admin/categories">Categories</NavLink>
            <NavLink to="/admin/customers">Customers</NavLink>
          </nav>
          <div className="admin-user"><ThemeToggle label /><span>{state.user.email}</span><button className="link-btn" onClick={logout}>Log out</button></div>
        </aside>
        <section className="admin-main"><Outlet /></section>
      </div>
    </AdminCtx.Provider>
  );
}
