import { useState } from 'react';
import { useFetch } from '../../lib/useFetch.js';
import { api, errorMessage } from '../../api/client.js';
import { ErrorBox, PageLoader } from '../../components/ui.jsx';
import { dateTime } from '../../lib/format.js';

export default function AdminMessages() {
  const { data, loading, error, reload } = useFetch('/admin/messages');
  const [err, setErr] = useState('');
  const toggle = async (m) => {
    try { await api.patch(`/admin/messages/${m.id}`, { status: m.status === 'new' ? 'handled' : 'new' }); reload(); }
    catch (e) { setErr(errorMessage(e)); }
  };
  if (loading) return <PageLoader />;
  return (
    <>
      <h1>Contact messages</h1>
      <ErrorBox>{error ? 'Could not load messages.' : err}</ErrorBox>
      {data?.messages.length === 0 && <p className="muted">No messages yet.</p>}
      {data?.messages.map((m) => (
        <article className={`panel msg ${m.status}`} key={m.id}>
          <div className="order-head">
            <div><strong>{m.subject}</strong><div className="muted small">{m.name} · <a className="link" href={`mailto:${m.email}`}>{m.email}</a>{m.phone ? ` · ${m.phone}` : ''} · {dateTime(m.createdAt)}</div></div>
            <div className="badges">
              <span className={`badge ${m.status === 'new' ? 'badge-pending' : 'badge-cancelled'}`}>{m.status === 'new' ? 'New' : 'Handled'}</span>
              <span className={`badge ${m.emailStatus === 'sent' ? 'badge-paid' : m.emailStatus === 'failed' ? 'badge-failed' : 'badge-pending'}`} title={m.emailError || ''}>
                {m.emailStatus === 'sent' ? 'Emailed to you' : m.emailStatus === 'failed' ? 'Email failed' : 'Email not set up'}
              </span>
            </div>
          </div>
          <p className="prewrap">{m.message}</p>
          <button className="btn btn-ghost btn-sm" onClick={() => toggle(m)}>{m.status === 'new' ? 'Mark handled' : 'Mark as new'}</button>
        </article>
      ))}
    </>
  );
}
