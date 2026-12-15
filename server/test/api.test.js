/**
 * End-to-end API tests (real PostgreSQL, Razorpay network call mocked).
 * Run:  set TEST_DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/lapzo_test   (a SEPARATE, empty database)
 *       npm test
 * WARNING: the schema of TEST_DATABASE_URL is wiped on every run.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (!TEST_DB) { console.log('Skipping API tests: set TEST_DATABASE_URL to a separate test database.'); process.exit(0); }
if (!/test/i.test(new URL(TEST_DB).pathname)) { console.error('Refusing to run: the test database name must contain "test".'); process.exit(1); }

Object.assign(process.env, {
  DATABASE_URL: TEST_DB, NODE_ENV: 'test', JWT_SECRET: 'j'.repeat(48), RAZORPAY_KEY_ID: 'rzp_test_key',
  RAZORPAY_KEY_SECRET: 'test_key_secret', RAZORPAY_WEBHOOK_SECRET: 'whsec_test', SHIPPING_FLAT_INR: '0',
});

const { pool, query } = await import('../src/config/db.js');
const { runMigrations } = await import('../src/db/migrate.js');
const { default: app } = await import('../src/app.js');
const { razorpay } = await import('../src/services/razorpay.js');
const { expireStaleOrders } = await import('../src/services/cleanup.js');
const bcrypt = (await import('bcryptjs')).default;

await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await runMigrations({ closePool: false });

let rpCounter = 0; let rpFail = false;
razorpay.orders.create = async (o) => {
  if (rpFail) throw new Error('gateway down');
  return { id: `order_TEST${++rpCounter}`, amount: o.amount };
};

const server = app.listen(0);
const BASE = `http://127.0.0.1:${server.address().port}/api`;

function client() {
  const jar = new Map();
  return async (method, path, body, extra = {}) => {
    const headers = { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...extra };
    if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    const res = await fetch(BASE + path, { method, headers, body: body instanceof FormData ? body : body && (typeof body === 'string' ? body : JSON.stringify(body)) });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i); const v = kv.slice(i + 1);
      if (!v || /Expires=Thu, 01 Jan 1970/i.test(c)) jar.delete(k); else jar.set(k, v);
    }
    let json = null; try { json = await res.json(); } catch { /* none */ }
    return { status: res.status, body: json };
  };
}
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
const uuid = () => crypto.randomUUID();
const checkoutBody = (items, key = uuid()) => ({
  idempotencyKey: key, items,
  customer: { name: 'Test Buyer', email: 'buyer@example.com', phone: '9999999999' },
  address: { line1: '12 Test Road', city: 'Delhi', state: 'Delhi', pincode: '110019' },
});
const stockOf = async (id) => (await query('SELECT stock FROM products WHERE id=$1', [id])).rows[0].stock;

const anon = client(); const alice = client(); const bob = client(); const admin = client();
let productId; let productSlug; let hiddenId;

test.after(async () => { server.close(); await pool.end(); });

test('health check', async () => assert.equal((await anon('GET', '/health')).status, 200));

test('registration, login, session and logout', async () => {
  assert.equal((await anon('POST', '/auth/register', { name: 'A', email: 'bad', phone: '1', password: 'short' })).status, 400);
  const r = await alice('POST', '/auth/register', { name: 'Alice Buyer', email: 'Alice@Example.com', phone: '9876543210', password: 'password123' });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.email, 'alice@example.com'); // normalised
  assert.equal((await anon('POST', '/auth/register', { name: 'Alice Two', email: 'alice@example.com', phone: '9876543210', password: 'password123' })).status, 409);
  assert.equal((await alice('GET', '/auth/me')).body.user.name, 'Alice Buyer');
  assert.equal((await anon('POST', '/auth/login', { email: 'alice@example.com', password: 'wrongpass1' })).status, 401);
  const l = client(); assert.equal((await l('POST', '/auth/login', { email: 'alice@example.com', password: 'password123' })).status, 200);
  await l('POST', '/auth/logout'); assert.equal((await l('GET', '/auth/me')).status, 401);
  assert.equal((await bob('POST', '/auth/register', { name: 'Bob Buyer', email: 'bob@example.com', phone: '9876543211', password: 'password123' })).status, 201);
  const hash = (await query('SELECT password_hash FROM users WHERE email=$1', ['alice@example.com'])).rows[0].password_hash;
  assert.notEqual(hash, 'password123'); assert.match(hash, /^\$2[aby]\$/); // bcrypt, never plaintext
});

test('admin area is separate and protected', async () => {
  await query(`INSERT INTO users (name,email,password_hash,role) VALUES ('Admin','admin@example.com',$1,'admin')`, [await bcrypt.hash('AdminPass!12345', 10)]);
  assert.equal((await alice('GET', '/admin/stats')).status, 401, 'customer session must not reach admin APIs');
  assert.equal((await anon('GET', '/admin/orders')).status, 401);
  assert.equal((await anon('POST', '/admin/login', { email: 'alice@example.com', password: 'password123' })).status, 401, 'customer creds on admin login');
  assert.equal((await anon('POST', '/auth/login', { email: 'admin@example.com', password: 'AdminPass!12345' })).status, 401, 'admin creds on customer login');
  assert.equal((await admin('POST', '/admin/login', { email: 'admin@example.com', password: 'AdminPass!12345' })).status, 200);
  assert.equal((await admin('GET', '/admin/stats')).status, 200);
});

test('admin manages categories, products, images and stock', async () => {
  const cat = await admin('POST', '/admin/categories', { name: 'Laptops' }); assert.equal(cat.status, 201);
  await admin('POST', '/admin/categories', { name: 'Screens' });
  assert.equal((await admin('POST', '/admin/products', { title: 'x', price: -5, stock: 1 })).status, 400);
  const p = await admin('POST', '/admin/products', { categoryId: cat.body.category.id, title: 'Test Laptop One', brand: 'Dell', model: 'T1', description: 'd', specs: { RAM: '8 GB' }, price: 1000.5, stock: 3, isActive: true });
  assert.equal(p.status, 201); productId = p.body.product.id; productSlug = p.body.product.slug;
  const h = await admin('POST', '/admin/products', { title: 'Hidden Product', brand: 'HP', price: 500, stock: 5, isActive: false }); hiddenId = h.body.product.id;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const f = new FormData(); f.append('images', new Blob([png], { type: 'image/png' }), 'a.png'); f.append('images', new Blob([png], { type: 'image/png' }), 'b.png');
  const up = await admin('POST', `/admin/products/${productId}/images`, f); assert.equal(up.status, 201); assert.equal(up.body.images.length, 2);
  const bad = new FormData(); bad.append('images', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'evil.png');
  assert.equal((await admin('POST', `/admin/products/${productId}/images`, bad)).status, 400, 'non-image content disguised as png');
  const ids = up.body.images.map((i) => i.id).reverse();
  assert.equal((await admin('PUT', `/admin/products/${productId}/images/order`, { ids })).status, 200);
  const detail = await anon('GET', `/products/${productSlug}`);
  assert.equal(detail.body.product.images.length, 2); assert.deepEqual(detail.body.product.specs, { RAM: '8 GB' });
  assert.equal((await admin('PATCH', `/admin/products/${productId}/stock`, { stock: 3 })).status, 200);
});

test('storefront browsing: search, filters, hidden products', async () => {
  const all = await anon('GET', '/products'); assert.equal(all.body.total, 1, 'hidden products are not listed');
  assert.equal((await anon('GET', `/products/${(await query('SELECT slug FROM products WHERE id=$1', [hiddenId])).rows[0].slug}`)).status, 404);
  assert.equal((await anon('GET', '/products?brand=dell')).body.total, 1);
  assert.equal((await anon('GET', '/products?brand=hp')).body.total, 0);
  assert.equal((await anon('GET', '/products?category=laptops&q=laptop&minPrice=900&maxPrice=1100')).body.total, 1);
  assert.equal((await anon('GET', '/products?maxPrice=10')).body.total, 0);
  assert.equal((await anon('GET', '/products?sort=bogus')).status, 400);
  const cats = (await anon('GET', '/categories')).body.categories.map((c) => c.slug);
  assert.deepEqual(cats, ['laptops'], 'empty categories are hidden from the storefront');
  assert.deepEqual((await anon('GET', '/brands')).body.brands, ['Dell']);
});

let order1;
test('checkout: validation, stock, server-side pricing and duplicate protection', async () => {
  assert.equal((await anon('POST', '/orders/checkout', checkoutBody([{ productId, quantity: 1 }]))).status, 401);
  assert.equal((await alice('POST', '/orders/checkout', { ...checkoutBody([]), items: [] })).status, 400);
  assert.equal((await alice('POST', '/orders/checkout', { ...checkoutBody([{ productId, quantity: 1 }]), address: { line1: 'x', city: 'D', state: 'D', pincode: '12' } })).status, 400);
  assert.equal((await alice('POST', '/orders/checkout', checkoutBody([{ productId: hiddenId, quantity: 1 }]))).status, 400, 'hidden product cannot be bought');
  assert.equal((await alice('POST', '/orders/checkout', checkoutBody([{ productId, quantity: 5 }]))).status, 409, 'more than stock');

  const key = uuid();
  const body = { ...checkoutBody([{ productId, quantity: 2 }], key), price: 1, total: 1 }; // tampered client price must be ignored
  const a = await alice('POST', '/orders/checkout', body); assert.equal(a.status, 201);
  assert.equal(a.body.amount, 200100, 'amount = DB price (1000.50) x 2, in paise');
  assert.equal(await stockOf(productId), 1, 'stock is reserved');
  const b = await alice('POST', '/orders/checkout', body); // double click / retry
  assert.equal(b.body.razorpayOrderId, a.body.razorpayOrderId);
  assert.equal((await query('SELECT count(*)::int AS n FROM orders')).rows[0].n, 1, 'no duplicate order');
  assert.equal(await stockOf(productId), 1, 'stock not reserved twice');
  order1 = a.body;
});

test('gateway failure rolls everything back', async () => {
  rpFail = true;
  const r = await alice('POST', '/orders/checkout', checkoutBody([{ productId, quantity: 1 }]));
  rpFail = false;
  assert.equal(r.status, 502);
  assert.equal(await stockOf(productId), 1); assert.equal((await query('SELECT count(*)::int AS n FROM orders')).rows[0].n, 1);
});

test('payment verification: signature required, owner only, idempotent', async () => {
  const pay = 'pay_TEST1';
  const forged = await alice('POST', '/payments/verify', { razorpay_order_id: order1.razorpayOrderId, razorpay_payment_id: pay, razorpay_signature: 'f'.repeat(64) });
  assert.equal(forged.status, 400);
  assert.equal((await query('SELECT payment_status FROM orders WHERE id=$1', [order1.orderId])).rows[0].payment_status, 'pending', 'forged signature does not mark paid');
  const good = hmac('test_key_secret', `${order1.razorpayOrderId}|${pay}`);
  const v = { razorpay_order_id: order1.razorpayOrderId, razorpay_payment_id: pay, razorpay_signature: good };
  assert.equal((await bob('POST', '/payments/verify', v)).status, 404, "another customer cannot verify someone else's order");
  const ok = await alice('POST', '/payments/verify', v); assert.equal(ok.status, 200);
  assert.equal(ok.body.order.paymentStatus, 'paid'); assert.equal(ok.body.order.status, 'confirmed');
  assert.equal((await alice('POST', '/payments/verify', v)).status, 200);
  assert.equal((await query('SELECT count(*)::int AS n FROM payments')).rows[0].n, 1, 'one payment row despite two verify calls');
  assert.equal((await alice('GET', `/orders/${order1.orderId}/pay`)).status, 409, 'paid order cannot be paid again');
});

test('webhook: signature, de-duplication, amount check, failures', async () => {
  const mk = async (qty) => (await alice('POST', '/orders/checkout', checkoutBody([{ productId, quantity: qty }]))).body;
  await query('UPDATE products SET stock=10 WHERE id=$1', [productId]);
  const o = await mk(1);
  const evt = (event, payment) => JSON.stringify({ event, payload: { payment: { entity: payment } } });
  const post = (raw, sig, id) => anon('POST', '/payments/webhook', raw, { 'x-razorpay-signature': sig, ...(id ? { 'x-razorpay-event-id': id } : {}) });
  const captured = evt('payment.captured', { id: 'pay_WH1', order_id: o.razorpayOrderId, amount: o.amount });
  assert.equal((await post(captured, 'bad', 'e1')).status, 400);
  assert.equal((await post(captured, hmac('whsec_test', captured), 'e1')).status, 200);
  assert.equal((await query('SELECT payment_status FROM orders WHERE id=$1', [o.orderId])).rows[0].payment_status, 'paid');
  assert.equal((await post(captured, hmac('whsec_test', captured), 'e1')).body.duplicate, true, 'same event id is ignored');

  const o2 = await mk(1);
  const wrong = evt('payment.captured', { id: 'pay_WH2', order_id: o2.razorpayOrderId, amount: 100 });
  await post(wrong, hmac('whsec_test', wrong), 'e2');
  assert.equal((await query('SELECT payment_status FROM orders WHERE id=$1', [o2.orderId])).rows[0].payment_status, 'pending', 'amount mismatch never marks paid');
  const failed = evt('payment.failed', { id: 'pay_WH3', order_id: o2.razorpayOrderId, amount: o2.amount });
  assert.equal((await post(failed, hmac('whsec_test', failed), 'e3')).status, 200);
  assert.equal((await query('SELECT payment_status FROM orders WHERE id=$1', [o2.orderId])).rows[0].payment_status, 'pending', 'a failed attempt can be retried');
  assert.equal((await alice('GET', `/orders/${o2.orderId}/pay`)).status, 200, 'retry payment is offered');
});

test('order tracking: customers only see their own orders', async () => {
  const mine = await alice('GET', '/orders/mine'); assert.ok(mine.body.orders.length >= 1);
  assert.equal(mine.body.orders[mine.body.orders.length - 1].orderNo, 'LZ-00001');
  assert.equal((await bob('GET', '/orders/mine')).body.orders.length, 0);
  assert.equal((await bob('GET', `/orders/${order1.orderId}`)).status, 404);
  assert.equal((await alice('GET', `/orders/${order1.orderId}`)).body.order.items[0].quantity, 2);
});

test('admin order handling rules', async () => {
  await query('UPDATE products SET stock=10 WHERE id=$1', [productId]);
  const unpaid = (await alice('POST', '/orders/checkout', checkoutBody([{ productId, quantity: 2 }]))).body;
  assert.equal(await stockOf(productId), 8);
  assert.equal((await admin('PATCH', `/admin/orders/${unpaid.orderId}`, { status: 'shipped' })).status, 400, 'cannot ship unpaid');
  assert.equal((await admin('PATCH', `/admin/orders/${unpaid.orderId}`, { paymentStatus: 'paid' })).status, 400, 'admin cannot mark paid by hand');
  assert.equal((await admin('PATCH', `/admin/orders/${unpaid.orderId}`, { paymentStatus: 'refunded' })).status, 400, 'cannot refund unpaid');
  assert.equal((await admin('PATCH', `/admin/orders/${unpaid.orderId}`, { status: 'cancelled' })).status, 200);
  assert.equal(await stockOf(productId), 10, 'cancel releases stock');
  assert.equal((await admin('PATCH', `/admin/orders/${unpaid.orderId}`, { status: 'processing' })).status, 400, 'cancelled order stays cancelled');
  const ship = await admin('PATCH', `/admin/orders/${order1.orderId}`, { status: 'shipped', adminNote: 'Courier ABC 123' });
  assert.equal(ship.status, 200); assert.equal(ship.body.order.status, 'shipped'); assert.equal(ship.body.order.adminNote, 'Courier ABC 123');
  assert.equal((await alice('GET', `/orders/${order1.orderId}`)).body.order.status, 'shipped', 'customer sees the updated status');
  const list = await admin('GET', '/admin/orders?paymentStatus=paid'); assert.ok(list.body.orders.length >= 2);
  assert.ok((await admin('GET', '/admin/customers')).body.customers.some((c) => c.email === 'alice@example.com'));
});

test('unpaid orders expire; a late payment is still honoured when stock allows', async () => {
  await query('UPDATE products SET stock=5 WHERE id=$1', [productId]);
  const o = (await alice('POST', '/orders/checkout', checkoutBody([{ productId, quantity: 2 }]))).body;
  await query(`UPDATE orders SET created_at = now() - interval '2 hours' WHERE id=$1`, [o.orderId]);
  await expireStaleOrders();
  assert.equal((await query('SELECT status FROM orders WHERE id=$1', [o.orderId])).rows[0].status, 'cancelled');
  assert.equal(await stockOf(productId), 5, 'expired order released its stock');
  const sig = hmac('test_key_secret', `${o.razorpayOrderId}|pay_LATE1`);
  const r = await alice('POST', '/payments/verify', { razorpay_order_id: o.razorpayOrderId, razorpay_payment_id: 'pay_LATE1', razorpay_signature: sig });
  assert.equal(r.body.order.status, 'confirmed'); assert.equal(await stockOf(productId), 3, 'stock re-reserved for the late payment');

  const o2 = (await alice('POST', '/orders/checkout', checkoutBody([{ productId, quantity: 3 }]))).body;
  await query(`UPDATE orders SET created_at = now() - interval '2 hours' WHERE id=$1`, [o2.orderId]);
  await expireStaleOrders();
  await query('UPDATE products SET stock=0 WHERE id=$1', [productId]); // sold out meanwhile
  const sig2 = hmac('test_key_secret', `${o2.razorpayOrderId}|pay_LATE2`);
  const r2 = await alice('POST', '/payments/verify', { razorpay_order_id: o2.razorpayOrderId, razorpay_payment_id: 'pay_LATE2', razorpay_signature: sig2 });
  assert.equal(r2.body.order.status, 'needs_review', 'paid but out of stock is flagged for the admin, never lost');
  assert.equal(await stockOf(productId), 0, 'no negative or partial stock');
  assert.equal((await admin('GET', '/admin/stats')).body.needsReview, 1);
});
