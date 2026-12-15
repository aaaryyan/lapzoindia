import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';
import { Seo } from '../lib/head.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { api, errorMessage } from '../api/client.js';
import { useSite } from '../lib/site.jsx';
import { leadSent } from '../lib/analytics.js';

const crumbs = [{ name: 'Home', path: '/' }, { name: 'Contact us', path: '/contact' }];
const blank = { name: '', email: '', phone: '', subject: '', message: '', consent: false, website: '' };

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email address.';
  if (f.phone.trim() && !/^[0-9+\-\s]{10,15}$/.test(f.phone.trim())) e.phone = 'Enter a valid phone number or leave it empty.';
  if (f.subject.trim().length < 3) e.subject = 'Please add a short subject.';
  if (f.message.trim().length < 10) e.message = 'Please write at least 10 characters.';
  if (!f.consent) e.consent = 'Please accept the Privacy Policy to continue.';
  return e;
}

export default function Contact() {
  const site = useSite();
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [serverError, setServerError] = useState('');
  const token = useRef('');
  const formRef = useRef(null);
  const [sp] = useSearchParams();
  const slug = /^[a-z0-9-]+$/.test(sp.get('product') || '') ? sp.get('product') : null;
  const asked = useFetch(slug ? `/products/${slug}` : null);
  useEffect(() => { // came from a product page: start the subject with that product
    const title = asked.data?.product?.title;
    if (title) setF((cur) => (cur.subject ? cur : { ...cur, subject: `Enquiry about ${title}`.slice(0, 120) }));
  }, [asked.data]);

  const loadToken = () => api.get('/contact/token').then((d) => { token.current = d.token; }).catch(() => {});
  useEffect(() => { loadToken(); }, []);

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }); };

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const errs = validate(f);
    setErrors(errs);
    if (Object.keys(errs).length) { formRef.current?.querySelector('[aria-invalid="true"]')?.focus(); return; }
    setStatus('sending'); setServerError('');
    try {
      await api.post('/contact', { ...f, name: f.name.trim(), subject: f.subject.trim(), message: f.message.trim(), token: token.current });
      setStatus('sent'); setF(blank); leadSent();
    } catch (err) { setStatus('error'); setServerError(errorMessage(err)); }
    loadToken();
  };

  const field = (k, label, props = {}) => (
    <div className="field">
      <label htmlFor={`c-${k}`}><span>{label}</span></label>
      <input id={`c-${k}`} value={f[k]} onChange={set(k)} aria-invalid={errors[k] ? 'true' : 'false'} aria-describedby={errors[k] ? `c-${k}-err` : undefined} {...props} />
      {errors[k] && <small id={`c-${k}-err`} className="field-error" role="alert">{errors[k]}</small>}
    </div>
  );

  return (
    <div className="container section">
      <Seo
        title="Contact Lapzo India | Nehru Place, New Delhi"
        description="Contact Lapzo India (SPS Laptop Parts Pvt. Ltd.), Nehru Place, New Delhi, with questions about laptops, motherboards, screens or your order."
        path="/contact" crumbs={crumbs}
      />
      <Breadcrumbs crumbs={crumbs} />
      <span className="eyebrow">Get in touch</span>
      <h1>Contact us</h1>
      <p className="lead-dark">Questions about a product, compatibility or an order? Send us a message and we will reply by email.</p>

      <div className="contact-layout">
        <div className="form-card">
          {status === 'sent' ? (
            <div role="status" aria-live="polite">
              <h2 className="sent-title">Thank you, your message has been sent.</h2>
              <p>We have received it and will reply to the email address you gave us.</p>
              <button className="btn btn-ghost" onClick={() => setStatus('idle')}>Send another message</button>
            </div>
          ) : (
            <form ref={formRef} onSubmit={submit} noValidate aria-describedby="contact-status">
              <div id="contact-status" aria-live="polite">
                {status === 'error' && <div className="alert alert-error" role="alert">{serverError}</div>}
              </div>
              <div className="form-grid">
                {field('name', 'Your name', { autoComplete: 'name', required: true, maxLength: 80 })}
                {field('email', 'Email', { type: 'email', autoComplete: 'email', required: true, maxLength: 120 })}
                {field('phone', 'Phone (optional)', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
                {field('subject', 'Subject', { required: true, maxLength: 120 })}
              </div>
              <div className="field">
                <label htmlFor="c-message"><span>Message</span></label>
                <textarea id="c-message" rows="6" required maxLength={4000} value={f.message} onChange={set('message')} aria-invalid={errors.message ? 'true' : 'false'} aria-describedby={errors.message ? 'c-message-err' : undefined} />
                {errors.message && <small id="c-message-err" className="field-error" role="alert">{errors.message}</small>}
              </div>
              <div className="hp" aria-hidden="true"> {/* spam trap: real visitors never see or fill this in */}
                <label>Website<input tabIndex={-1} autoComplete="off" name="website" value={f.website} onChange={set('website')} /></label>
              </div>
              <div className="check consent-check">
                <input id="c-consent" type="checkbox" checked={f.consent} onChange={set('consent')} aria-invalid={errors.consent ? 'true' : 'false'} />
                <label htmlFor="c-consent">I agree that Lapzo India may use these details to reply to me, as described in the <Link className="link" to="/privacy-policy">Privacy Policy</Link>.</label>
              </div>
              {errors.consent && <small className="field-error" role="alert">{errors.consent}</small>}
              <button className="btn btn-lg" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send message'}</button>
            </form>
          )}
        </div>

        <aside className="contact-info">
          <h2>Lapzo India</h2>
          <p>{site.legalName}<br />{site.streetAddress ? <>{site.streetAddress}<br /></> : null}Nehru Place, New Delhi{site.postalCode ? ` ${site.postalCode}` : ''}<br />India</p>
          {site.email && <p><strong>Email:</strong> <a className="link" href={`mailto:${site.email}`}>{site.email}</a></p>}
          {site.phone && <p><strong>Phone:</strong> <a className="link" href={`tel:${site.phone.replace(/\s+/g, '')}`}>{site.phone}</a></p>}
          <p className="muted small">Looking for something specific? <Link className="link" to="/catalogue">Browse the catalogue</Link> or read <Link className="link" to="/about">about us</Link>.</p>
        </aside>
      </div>
    </div>
  );
}
