import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../api/client.js';
import { ErrorBox, Field } from '../components/ui.jsx';
import { Seo } from '../lib/head.jsx';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/account/orders');

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await login(f.email, f.password); nav(safeNext(sp.get('next')), { replace: true }); }
    catch (err) { setError(errorMessage(err)); setBusy(false); }
  };
  return (
    <div className="container section auth">
      <Seo title="Log in | Lapzo India" description="Log in to your Lapzo India account to view orders and check out faster." noindex />
      <form className="form-card" onSubmit={submit}>
        <h1>Log in</h1>
        <ErrorBox>{error}</ErrorBox>
        <Field label="Email"><input type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <button className="btn btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted small center">New here? <Link className="link" to={`/register${sp.get('next') ? `?next=${encodeURIComponent(sp.get('next'))}` : ''}`}>Create an account</Link></p>
      </form>
    </div>
  );
}
