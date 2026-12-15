import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../../api/client.js';
import { ErrorBox, Field } from '../../components/ui.jsx';
import { Seo } from '../../lib/head.jsx';

export default function AdminLogin() {
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.post('/admin/login', f); nav('/admin', { replace: true }); }
    catch (err) { setError(errorMessage(err)); setBusy(false); }
  };
  return (
    <div className="admin-login">
      <Seo title="Admin sign in | Lapzo India" description="Lapzo India store administration." noindex />
      <form className="form-card" onSubmit={submit}>
        <div className="logo dark">LAPZO<span>.</span></div>
        <h1>Admin sign in</h1>
        <ErrorBox>{error}</ErrorBox>
        <Field label="Email"><input type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <button className="btn btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
