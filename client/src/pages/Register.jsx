import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../api/client.js';
import { ErrorBox, Field } from '../components/ui.jsx';
import { Seo } from '../lib/head.jsx';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/account/orders');

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await register(f); nav(safeNext(sp.get('next')), { replace: true }); }
    catch (err) { setError(errorMessage(err)); setBusy(false); }
  };
  return (
    <div className="container section auth">
      <Seo title="Create account | Lapzo India" description="Create a Lapzo India account to order laptops, motherboards and screens and track your orders." noindex />
      <form className="form-card" onSubmit={submit}>
        <h1>Create account</h1>
        <ErrorBox>{error}</ErrorBox>
        <Field label="Full name"><input required minLength={2} autoComplete="name" value={f.name} onChange={set('name')} /></Field>
        <Field label="Email"><input type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Phone"><input type="tel" required autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Password" hint="At least 8 characters"><input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
        <button className="btn btn-block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p className="muted small center">Already registered? <Link className="link" to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
