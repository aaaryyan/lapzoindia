/**
 * SEO, server-side rendering, redirects, contact form, images and admin inbox tests.
 * Needs the client built first:  cd client && npm run build   (creates dist and dist-ssr)
 * Run with the same TEST_DATABASE_URL as api.test.js.  The schema of that database is wiped on every run.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import httpMod from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (!TEST_DB) { console.log('Skipping SEO tests: set TEST_DATABASE_URL to a separate test database.'); process.exit(0); }
if (!/test/i.test(new URL(TEST_DB).pathname)) { console.error('Refusing to run: the test database name must contain "test".'); process.exit(1); }
const ROOT = path.resolve(import.meta.dirname, '../..');
if (!fs.existsSync(path.join(ROOT, 'client/dist-ssr/entry-server.js'))) { console.log('Skipping SEO tests: build the client first (cd client && npm run build).'); process.exit(0); }

// ---- a tiny fake SMTP server so the REAL nodemailer code path is exercised ----
const mails = []; let smtpReject = false;
const smtp = net.createServer((sock) => {
  let buf = ''; let inData = false;
  sock.write('220 fake ESMTP\r\n');
  sock.on('data', (c) => {
    buf += c.toString();
    for (;;) {
      if (inData) { const end = buf.indexOf('\r\n.\r\n'); if (end === -1) break; mails.push(buf.slice(0, end)); buf = buf.slice(end + 5); inData = false; sock.write('250 queued\r\n'); continue; }
      const nl = buf.indexOf('\r\n'); if (nl === -1) break;
      const line = buf.slice(0, nl); buf = buf.slice(nl + 2); const cmd = line.slice(0, 4).toUpperCase();
      if (cmd === 'EHLO' || cmd === 'HELO') sock.write('250-fake\r\n250 8BITMIME\r\n');
      else if (cmd === 'MAIL' || cmd === 'RCPT') sock.write(smtpReject ? '550 rejected\r\n' : '250 ok\r\n');
      else if (cmd === 'DATA') { inData = true; sock.write('354 go\r\n'); }
      else if (cmd === 'QUIT') { sock.write('221 bye\r\n'); sock.end(); } else sock.write('250 ok\r\n');
    }
  });
});
await new Promise((r) => smtp.listen(0, '127.0.0.1', r));

Object.assign(process.env, {
  DATABASE_URL: TEST_DB, NODE_ENV: 'test', JWT_SECRET: 'j'.repeat(48), RAZORPAY_KEY_ID: 'rzp_test_key',
  RAZORPAY_KEY_SECRET: 'super_secret_razorpay_value', RAZORPAY_WEBHOOK_SECRET: 'whsec_test', SHIPPING_FLAT_INR: '0',
  SITE_URL: 'https://lapzoindia.com', ENABLE_SSR: 'true', GA_MEASUREMENT_ID: 'G-TEST123456',
  GSC_VERIFICATION: 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEF', BUSINESS_EMAIL: 'hello@lapzoindia.com',
  CONTACT_TO_EMAIL: 'owner@lapzoindia.com', SMTP_FROM: 'Lapzo <no-reply@lapzoindia.com>',
  SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.address().port), SMTP_SECURE: 'false',
});

const { pool, query } = await import('../src/config/db.js');
const { runMigrations } = await import('../src/db/migrate.js');
const { default: app } = await import('../src/app.js');
const { loadLegacyMap, resolveRedirect } = await import('../src/middleware/redirects.js');
const bcrypt = (await import('bcryptjs')).default;
const sharp = (await import('sharp')).default;

await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await runMigrations({ closePool: false });
const server = app.listen(0);
const BASE = `http://127.0.0.1:${server.address().port}`;
let ipCounter = 10;
const nextIp = () => `203.0.113.${++ipCounter}`;

async function http(method, p, { body, headers = {}, cookie, redirect = 'manual', ip } = {}) {
  const h = { 'x-forwarded-for': ip || nextIp(), ...headers };
  if (cookie) h.cookie = cookie;
  if (body && !(body instanceof FormData)) h['content-type'] = 'application/json';
  const res = await fetch(BASE + p, { method, headers: h, redirect, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, text, json, headers: res.headers };
}
const get = (p, o) => http('GET', p, o);
const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json" data-seo>(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1].replace(/\\u003c/g, '<').replace(/\\u003e/g, '>').replace(/\\u0026/g, '&')));
const meta = (html, attr, name) => (html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`)) || [])[1];
const unesc = (s) => (s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const title = (html) => unesc((html.match(/<title[^>]*>([^<]*)<\/title>/) || [])[1]);
const canonical = (html) => (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
const h1s = (html) => (html.match(/<h1[\s>]/g) || []).length;

let adminCookie; let productSlug; let hiddenSlug; let productId;
test.after(async () => { server.close(); smtp.close(); await pool.end(); });

test('setup: admin, categories, products', async () => {
  await query(`INSERT INTO users (name,email,password_hash,role) VALUES ('Admin','admin@example.com',$1,'admin')`, [await bcrypt.hash('AdminPass!12345', 10)]);
  const login = await http('POST', '/api/admin/login', { body: { email: 'admin@example.com', password: 'AdminPass!12345' } });
  adminCookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const cat = await query(`INSERT INTO categories (name,slug) VALUES ('Laptops','laptops'),('Screens','screens'),('Motherboards','motherboards') RETURNING id,slug`);
  const lap = cat.rows.find((c) => c.slug === 'laptops').id;
  const p1 = await query(`INSERT INTO products (category_id,title,slug,brand,model,description,specs,price,stock,is_active) VALUES ($1,'Dell Latitude Test One','dell-latitude-test-one','Dell','Latitude 1','A reliable refurbished business laptop for office work and study. Supplied refurbished with 8 GB RAM.','{"RAM":"8 GB"}',1000.5,3,true) RETURNING id,slug`, [lap]);
  const p2 = await query(`INSERT INTO products (category_id,title,slug,brand,description,specs,price,stock,is_active) VALUES ($1,'HP Hidden Draft','hp-hidden-draft','HP','Not for sale yet.','{}',0,0,false) RETURNING slug`, [lap]);
  await query(`INSERT INTO products (category_id,title,slug,brand,description,specs,price,stock,is_active) VALUES ($1,'Dell Latitude Test Two','dell-latitude-test-two','Dell','A second refurbished laptop used for related products.','{}',2000,2,true)`, [lap]);
  productId = p1.rows[0].id; productSlug = p1.rows[0].slug; hiddenSlug = p2.rows[0].slug;
});

test('robots.txt allows public pages and blocks private areas', async () => {
  const r = await get('/robots.txt');
  assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/plain/);
  assert.match(r.text, /User-agent: \*/); assert.match(r.text, /Allow: \//);
  for (const p of ['/admin', '/api/', '/cart', '/checkout', '/login', '/register', '/account']) assert.ok(r.text.split('\n').includes(`Disallow: ${p}`), `robots must block ${p}`);
  assert.match(r.text, /Sitemap: https:\/\/lapzoindia\.com\/sitemap\.xml/);
});

test('sitemap.xml lists canonical public pages and visible products only', async () => {
  const r = await get('/sitemap.xml');
  assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /xml/);
  const locs = [...r.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const u of ['/', '/catalogue', '/category/laptops', `/product/${productSlug}`, '/product/dell-latitude-test-two', '/about', '/contact', '/privacy-policy']) assert.ok(locs.includes(`https://lapzoindia.com${u}`), `missing ${u}`);
  assert.ok(!locs.some((l) => l.includes(hiddenSlug)), 'hidden product must not be listed');
  assert.ok(!locs.some((l) => /category\/(screens|motherboards)/.test(l)), 'empty categories are not listed');
  assert.ok(!locs.some((l) => /\/(cart|checkout|login|register|account|admin|api)/.test(l)), 'no private URLs');
  assert.equal(new Set(locs).size, locs.length, 'no duplicate URLs');
  assert.ok(locs.every((l) => l.startsWith('https://lapzoindia.com')), 'absolute canonical URLs');
});

test('home page is server-rendered with full SEO metadata', async () => {
  const r = await get('/'); const h = r.text;
  assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/html/);
  assert.ok(!h.includes('<!--app-'), 'no template placeholders left');
  assert.equal(h1s(h), 1); assert.match(h, /class="card product-card/, 'product cards are in the HTML (not JS-only)');
  assert.ok(title(h).length > 20 && title(h).length <= 90); assert.equal(canonical(h), 'https://lapzoindia.com/');
  const d = meta(h, 'name', 'description'); assert.ok(d.length >= 80 && d.length <= 160, `description length ${d.length}`);
  assert.equal(meta(h, 'name', 'robots'), 'index,follow,max-image-preview:large');
  assert.equal(meta(h, 'name', 'google-site-verification'), 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEF');
  const types = ldBlocks(h).map((b) => b['@type']); assert.deepEqual(types.sort(), ['Organization', 'WebSite']);
  const org = ldBlocks(h).find((b) => b['@type'] === 'Organization');
  assert.equal(org.legalName, 'SPS Laptop Parts Pvt. Ltd.'); assert.equal(org.email, 'hello@lapzoindia.com'); assert.equal(org.logo, 'https://lapzoindia.com/logo.png');
  assert.ok(!('telephone' in org) && !('sameAs' in org) && !('aggregateRating' in org), 'unverified details are never invented');
  assert.match(h, /id="__SITE__"/); assert.match(h, /"gaId":"G-TEST123456"/);
  assert.ok(!h.includes('super_secret_razorpay_value') && !h.includes('j'.repeat(48)) && !/password_hash/i.test(h), 'no secrets in the HTML');
});

test('product page: metadata, social tags, Product + Breadcrumb schema', async () => {
  const r = await get(`/product/${productSlug}`); const h = r.text;
  assert.equal(r.status, 200); assert.equal(h1s(h), 1);
  assert.equal(title(h), 'Dell Latitude Test One | Lapzo India');
  assert.equal(canonical(h), `https://lapzoindia.com/product/${productSlug}`);
  assert.equal(meta(h, 'property', 'og:type'), 'product'); assert.equal(meta(h, 'property', 'og:url'), canonical(h));
  assert.equal(unesc(meta(h, 'property', 'og:title')), title(h)); assert.equal(meta(h, 'name', 'twitter:card'), 'summary_large_image');
  assert.equal(meta(h, 'property', 'product:price:amount'), '1000.50'); assert.equal(meta(h, 'property', 'product:price:currency'), 'INR');
  assert.match(meta(h, 'property', 'og:image'), /^https:\/\/lapzoindia\.com\//); assert.equal(meta(h, 'name', 'twitter:image'), meta(h, 'property', 'og:image'));
  const blocks = ldBlocks(h);
  const prod = blocks.find((b) => b['@type'] === 'Product');
  assert.equal(prod.name, 'Dell Latitude Test One'); assert.equal(prod.brand.name, 'Dell');
  assert.deepEqual([prod.offers.price, prod.offers.priceCurrency, prod.offers.availability], ['1000.50', 'INR', 'https://schema.org/InStock']);
  assert.equal(prod.offers.itemCondition, 'https://schema.org/RefurbishedCondition');
  assert.ok(!('aggregateRating' in prod) && !('review' in prod), 'no invented ratings or reviews');
  const bc = blocks.find((b) => b['@type'] === 'BreadcrumbList');
  assert.deepEqual(bc.itemListElement.map((i) => i.position), [1, 2, 3, 4]);
  assert.deepEqual(bc.itemListElement.map((i) => i.name).slice(0, 3), ['Home', 'Catalogue', 'Laptops']);
  assert.ok(bc.itemListElement.every((i) => i.item.startsWith('https://lapzoindia.com/')));
  assert.match(h, /<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>/); assert.match(h, /aria-current="page"/);
  assert.match(h, /href="\/product\/dell-latitude-test-two"/, 'related products are linked');
});

test('every public page has a unique title and description', async () => {
  const pages = ['/', '/catalogue', '/category/laptops', `/product/${productSlug}`, '/product/dell-latitude-test-two', '/about', '/contact', '/privacy-policy'];
  const seen = { t: new Set(), d: new Set() };
  for (const p of pages) {
    const r = await get(p); assert.equal(r.status, 200, p); assert.equal(h1s(r.text), 1, `${p} needs exactly one h1`);
    const t = title(r.text); const d = meta(r.text, 'name', 'description');
    assert.ok(t.length >= 15 && t.length <= 95, `${p} title length ${t.length}`); assert.ok(d.length >= 50 && d.length <= 160, `${p} description length ${d.length}`);
    assert.ok(!seen.t.has(t), `duplicate title: ${t}`); assert.ok(!seen.d.has(d), `duplicate description on ${p}`);
    seen.t.add(t); seen.d.add(d); assert.equal(canonical(r.text), `https://lapzoindia.com${p}`, p);
    for (const b of ldBlocks(r.text)) assert.equal(b['@context'], 'https://schema.org');
  }
});

test('filtered/paginated views are noindex with a canonical to the base page', async () => {
  const f = await get('/catalogue?brand=Dell&sort=price_asc');
  assert.equal(meta(f.text, 'name', 'robots'), 'noindex,follow'); assert.equal(canonical(f.text), 'https://lapzoindia.com/catalogue');
  const c = await get('/category/laptops?q=dell'); assert.equal(canonical(c.text), 'https://lapzoindia.com/category/laptops');
  const data = JSON.parse(f.text.match(/id="__DATA__">(.*?)<\/script>/s)[1]);
  assert.ok(data['/products?brand=Dell&sort=price_asc'].products.length >= 1, 'server data is keyed so the browser can reuse it');
  const empty = await get('/category/motherboards'); assert.equal(empty.status, 200); assert.equal(meta(empty.text, 'name', 'robots'), 'noindex,follow', 'empty category is not indexed');
});

test('404s: unknown pages, products and categories return real 404 with a branded page', async () => {
  for (const p of ['/nope/nothing', `/product/${hiddenSlug}`, '/product/missing-product', '/category/missing']) {
    const r = await get(p);
    assert.equal(r.status, 404, p); assert.match(r.headers.get('x-robots-tag'), /noindex/); assert.equal(h1s(r.text), 1);
    assert.match(r.text, /<h1[^>]*>Page not found<\/h1>/); assert.match(r.text, /href="\/catalogue"/); assert.match(r.text, /href="\/contact"/);
    assert.equal(meta(r.text, 'name', 'robots'), 'noindex,follow');
  }
  assert.equal((await get('/missing-file.png')).status, 404);
  assert.equal((await get('/api/does-not-exist')).status, 404);
});

test('private pages are marked noindex and never server-render customer data', async () => {
  for (const p of ['/cart', '/checkout', '/login', '/register', '/account/orders', '/account/orders/5', '/admin', '/admin/orders']) {
    const r = await get(p); assert.equal(r.status, 200, p);
    assert.match(r.headers.get('x-robots-tag'), /noindex/, p); assert.equal(meta(r.text, 'name', 'robots'), 'noindex,nofollow', p);
    assert.ok(!r.text.includes('id="__DATA__"'), `${p} is a client-rendered shell`);
  }
  assert.match((await get('/api/products')).headers.get('x-robots-tag'), /noindex/);
});

test('301 redirects: single hop, no chains, no loops', async () => {
  const cases = [
    ['/catalogue/', '/catalogue'], ['/Catalogue', '/catalogue'], ['/about-us', '/about'], ['/contact-us/', '/contact'], ['/index.html', '/'], ['/home', '/'],
    ['/shop', '/catalogue'], ['/privacy', '/privacy-policy'], ['/laptops', '/category/laptops'], ['/catalogue?category=screens', '/category/screens'],
    ['/catalogue?category=laptops&brand=Dell', '/category/laptops?brand=Dell'], ['/ABOUT-US/', '/about'],
  ];
  for (const [from, to] of cases) {
    const r = await get(from); assert.equal(r.status, 301, from); assert.equal(new URL(r.headers.get('location'), BASE).pathname + new URL(r.headers.get('location'), BASE).search, to, from);
    const next = await get(to); assert.equal(next.status, 200, `${from} -> ${to} must end on a 200 page (no chain)`);
  }
  const www = await new Promise((resolve, reject) => { // fetch() cannot override the Host header, so use the raw http module
    httpMod.get({ host: '127.0.0.1', port: server.address().port, path: '/about', headers: { host: 'www.lapzoindia.com' } }, (res) => { res.resume(); resolve({ status: res.statusCode, location: res.headers.location }); }).on('error', reject);
  });
  assert.equal(www.status, 301); assert.equal(www.location, 'https://lapzoindia.com/about');
  assert.equal((await get('/about')).status, 200, 'normal URLs are not redirected');
  // chain collapsing and loop detection in the redirect table
  const map = loadLegacyMap({ '/a': '/b', '/b': '/c', '/loop1': '/loop2', '/loop2': '/loop1', '/self': '/self' });
  assert.equal(map['/a'], '/c'); assert.ok(!('/loop1' in map) && !('/self' in map));
  assert.equal(resolveRedirect({ host: 'lapzoindia.com', pathname: '/about', search: '' }), null);
});

test('contact form: validation and spam protection', async () => {
  const good = (token) => ({ name: 'Test Person', email: 'person@example.com', phone: '9876543210', subject: 'Question about a laptop', message: 'Hello, is the Dell Latitude 5300 still available? Thank you.', consent: true, token, website: '' });
  const token = async () => (await get('/api/contact/token')).json.token;
  assert.equal((await http('POST', '/api/contact', { body: { ...good('x') } })).status, 400, 'bad token');
  assert.equal((await http('POST', '/api/contact', { body: { ...good(await token()) } })).status, 400, 'submitted too fast (bot-like)');
  const t = await token(); await new Promise((r) => setTimeout(r, 3200));
  const bad = await http('POST', '/api/contact', { body: { name: 'A', email: 'nope', subject: 'x', message: 'short', consent: false, token: t } });
  assert.equal(bad.status, 400); assert.deepEqual(bad.json.details.map((d) => d.field).sort(), ['consent', 'email', 'message', 'name', 'subject']);
  const hp = await http('POST', '/api/contact', { body: { ...good(t), website: 'http://spam.example' } });
  assert.equal(hp.status, 200, 'honeypot bots get a fake success'); assert.equal((await query('SELECT count(*)::int AS n FROM contact_messages')).rows[0].n, 0, 'but nothing is stored');
  const links = await http('POST', '/api/contact', { body: { ...good(t), message: 'buy http://a.example http://b.example http://c.example now now' } });
  assert.equal(links.status, 400);
  const noConsent = await http('POST', '/api/contact', { body: { ...good(t), consent: false } }); assert.equal(noConsent.status, 400);
  const ip = '198.51.100.7'; let last;
  for (let i = 0; i < 7; i++) last = await http('POST', '/api/contact', { ip, body: { ...good(t), consent: false } });
  assert.equal(last.status, 429, 'rate limit after 6 attempts per hour');
});

test('contact form: message is stored AND emailed through SMTP; failures are recorded honestly', async () => {
  const body = (t, extra = {}) => ({ name: 'Real Person', email: 'real@example.com', phone: '', subject: 'Order question', message: 'Please tell me when the HP EliteBook is back in stock.', consent: true, token: t, website: '', ...extra });
  const t1 = (await get('/api/contact/token')).json.token; await new Promise((r) => setTimeout(r, 3200));
  const ok = await http('POST', '/api/contact', { body: body(t1) });
  assert.equal(ok.status, 201); assert.equal(ok.json.ok, true);
  const row = (await query('SELECT * FROM contact_messages WHERE email=$1', ['real@example.com'])).rows[0];
  assert.equal(row.email_status, 'sent'); assert.equal(row.status, 'new'); assert.ok(row.ip_hash && !row.ip_hash.includes('.'), 'only a hash of the IP is kept');
  assert.equal(mails.length, 1); const m = mails[0];
  assert.match(m, /To:.*owner@lapzoindia\.com/i); assert.match(m, /Subject: \[Lapzo contact\] Order question/); assert.match(m, /Reply-To:.*real@example\.com/i); assert.match(m, /HP EliteBook is back in stock/);

  smtpReject = true;
  const t2 = (await get('/api/contact/token')).json.token; await new Promise((r) => setTimeout(r, 3200));
  const failed = await http('POST', '/api/contact', { body: body(t2, { email: 'second@example.com', subject: 'Second question' }) });
  smtpReject = false;
  assert.equal(failed.status, 201, 'the message is still saved so it is never lost');
  const row2 = (await query('SELECT * FROM contact_messages WHERE email=$1', ['second@example.com'])).rows[0];
  assert.equal(row2.email_status, 'failed'); assert.ok(row2.email_error);
});

test('admin inbox for contact messages', async () => {
  assert.equal((await get('/api/admin/messages')).status, 401);
  const list = await get('/api/admin/messages', { cookie: adminCookie }); assert.equal(list.status, 200); assert.equal(list.json.messages.length, 2);
  assert.deepEqual(new Set(list.json.messages.map((m) => m.emailStatus)), new Set(['sent', 'failed']));
  const id = list.json.messages[0].id;
  assert.equal((await http('PATCH', `/api/admin/messages/${id}`, { cookie: adminCookie, body: { status: 'handled' } })).json.status, 'handled');
  assert.equal((await get('/api/admin/stats', { cookie: adminCookie })).json.newMessages, 1);
});

test('uploaded photos are optimised: WebP copies, size cap, <picture>, social image', async () => {
  const jpg = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: { r: 200, g: 120, b: 30 } } }).jpeg().toBuffer();
  const form = new FormData(); form.append('images', new Blob([jpg], { type: 'image/jpeg' }), 'photo.jpg');
  const up = await http('POST', `/api/admin/products/${productId}/images`, { cookie: adminCookie, body: form });
  assert.equal(up.status, 201); const url = up.json.images[0].url; const base = path.join(ROOT, 'server', url.replace(/\.[^.]+$/, ''));
  const file = path.join(ROOT, 'server', url);
  assert.ok((await sharp(file).metadata()).width <= 1600, 'original capped at 1600px');
  for (const w of [400, 800, 1200]) { assert.ok(fs.existsSync(`${base}-${w}.webp`), `${w}px WebP exists`); assert.equal((await sharp(`${base}-${w}.webp`).metadata()).format, 'webp'); }
  const page = (await get(`/product/${productSlug}`)).text;
  assert.match(page, /<source type="image\/webp"[^>]*srcSet="[^"]*-400\.webp 400w/); assert.match(page, new RegExp(`og:image" content="https://lapzoindia.com${url}"`));
  assert.match(page, /loading="eager"[^>]*fetchpriority="high"/);
  assert.deepEqual(ldBlocks(page).find((b) => b['@type'] === 'Product').image, [`https://lapzoindia.com${url}`]);
  const alts = [...page.matchAll(/<img[^>]*alt="([^"]*)"/g)].map((m) => m[1]); assert.ok(alts.some((a) => /Dell Latitude Test One/.test(a)), 'descriptive alt text');
  const bad = new FormData(); bad.append('images', new Blob([Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, 7)])], { type: 'image/jpeg' }), 'broken.jpg');
  assert.equal((await http('POST', `/api/admin/products/${productId}/images`, { cookie: adminCookie, body: bad })).status, 400, 'corrupt image rejected');
  const sm = (await get('/sitemap.xml')).text; assert.match(sm, new RegExp(`<image:loc>https://lapzoindia.com${url}</image:loc>`));
  const img = up.json.images[0]; assert.equal((await http('DELETE', `/api/admin/images/${img.id}`, { cookie: adminCookie })).status, 200);
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(!fs.existsSync(file) && !fs.existsSync(`${base}-800.webp`), 'deleting a photo also removes its WebP copies');
});

test('caching headers', async () => {
  const html = await get('/'); assert.equal(html.headers.get('cache-control'), 'no-cache');
  const asset = html.text.match(/\/assets\/[^"]+\.js/)[0]; const a = await get(asset);
  assert.equal(a.status, 200); assert.match(a.headers.get('cache-control'), /immutable/); assert.match(a.headers.get('cache-control'), /31536000/);
});
