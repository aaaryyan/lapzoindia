// Google Analytics 4, loaded ONLY after the visitor accepts analytics cookies.
// Only product / order facts are sent. Never names, emails, phone numbers, addresses, passwords or payment data.
const KEY = 'lapzo_consent_v1';
const TX_KEY = 'lapzo_ga_purchases';
let gaId = null; let loaded = false;

export const getConsent = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

export function initAnalytics(id) {
  gaId = id || null;
  if (gaId && getConsent()?.analytics === true) load();
}

function load() {
  if (!gaId) return;
  window[`ga-disable-${gaId}`] = false;
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
  window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  window.gtag('js', new Date());
  window.gtag('config', gaId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  document.head.appendChild(s);
}

function disable() {
  if (gaId) window[`ga-disable-${gaId}`] = true;
  document.cookie.split(';').map((c) => c.trim().split('=')[0]).filter((n) => /^_ga(_|$)/.test(n)).forEach((n) => {
    document.cookie = `${n}=; Max-Age=0; path=/`;
    document.cookie = `${n}=; Max-Age=0; path=/; domain=.${location.hostname.replace(/^www\./, '')}`;
  });
}

export function setConsent(analytics) {
  try { localStorage.setItem(KEY, JSON.stringify({ analytics: !!analytics, at: Date.now() })); } catch { /* storage blocked */ }
  if (analytics) load(); else disable();
  window.dispatchEvent(new Event('lapzo:consent-changed'));
}

const active = () => !!gaId && loaded && getConsent()?.analytics === true && !location.pathname.startsWith('/admin');
const cleanPath = (p) => p.replace(/^\/account\/orders\/\d+/, '/account/orders/:id').split('?')[0];

export function track(event, params = {}) { if (active()) window.gtag('event', event, params); }
export function pageView(path, title) {
  const p = cleanPath(path);
  track('page_view', { page_path: p, page_title: title, page_location: `${location.origin}${p}` });
}

const item = (p, qty = 1) => ({ item_id: String(p.id ?? p.productId), item_name: p.title, item_variant: p.variantLabel || undefined, item_brand: p.brand || undefined, item_category: p.category?.name || undefined, price: Number(p.price), quantity: qty });
const money = (v) => Number(Number(v).toFixed(2));

export const viewItem = (p) => Number(p.price) > 0 && track('view_item', { currency: 'INR', value: money(p.price), items: [item(p)] });
export const addToCart = (p, qty, variant = null) => {
  const line = { ...p, price: variant ? variant.price : p.price, variantLabel: variant?.label };
  track('add_to_cart', { currency: 'INR', value: money(line.price * qty), items: [item(line, qty)] });
};
export const removeFromCart = (i) => track('remove_from_cart', { currency: 'INR', value: money(i.price * i.qty), items: [item(i, i.qty)] });
export const beginCheckout = (items, value) => track('begin_checkout', { currency: 'INR', value: money(value), items: items.map((i) => item(i, i.qty)) });
export const leadSent = () => track('generate_lead', { form: 'contact' });

// Fires once per order, even if the page is reloaded
export function purchase(order) {
  if (!active() || order.paymentStatus !== 'paid') return false;
  let sent = [];
  try { sent = JSON.parse(localStorage.getItem(TX_KEY)) || []; } catch { /* ignore */ }
  if (sent.includes(order.orderNo)) return false;
  track('purchase', { transaction_id: order.orderNo, currency: 'INR', value: money(order.total), shipping: money(order.shipping),
    items: order.items.map((i) => item({ productId: i.productId, title: i.title, price: i.price, variantLabel: i.variant }, i.quantity)) });
  try { localStorage.setItem(TX_KEY, JSON.stringify([...sent, order.orderNo].slice(-50))); } catch { /* ignore */ }
  return true;
}
