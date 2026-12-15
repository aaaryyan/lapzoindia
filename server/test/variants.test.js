/**
 * Product variants (different specifications of one laptop, each with its own price and stock),
 * and products that are visible without a price or without stock.
 * Run with the same TEST_DATABASE_URL as the other tests.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (!TEST_DB) { console.log('Skipping variant tests: set TEST_DATABASE_URL.'); process.exit(0); }
if (!/test/i.test(new URL(TEST_DB).pathname)) { console.error('Refusing to run: the test database name must contain "test".'); process.exit(1); }
Object.assign(process.env, {
  DATABASE_URL: TEST_DB, NODE_ENV: 'test', JWT_SECRET: 'j'.repeat(48), RAZORPAY_KEY_ID: 'rzp_test_key',
  RAZORPAY_KEY_SECRET: 'test_key_secret', RAZORPAY_WEBHOOK_SECRET: 'whsec_test', SHIPPING_FLAT_INR: '0', SITE_URL: 'https://lapzoindia.com',
});
const { pool, query } = await import('../src/config/db.js');
const { runMigrations } = await import('../src/db/migrate.js');
const { default: app } = await import('../src/app.js');
const { razorpay } = await import('../src/services/razorpay.js');
const { expireStaleOrders } = await import('../src/services/cleanup.js');
const bcrypt = (await import('bcryptjs')).default;

await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await runMigrations({ closePool: false });
let rp = 0; razorpay.orders.create = async (o) => ({ id: `order_V${++rp}`, amount: o.amount });
const server = app.listen(0); const BASE = `http://127.0.0.1:${server.address().port}/api`;
function client() {
  const jar = new Map();
  return async (method, path, body) => {
    const headers = body ? { 'Content-Type': 'application/json' } : {};
    if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const v = kv.slice(i + 1); if (!v) jar.delete(kv.slice(0, i)); else jar.set(kv.slice(0, i), v); }
    let json = null; try { json = await res.json(); } catch { /* none */ }
    return { status: res.status, body: json };
  };
}
const anon = client(); const buyer = client(); const admin = client();
const hmac = (s, d) => crypto.createHmac('sha256', s).update(d).digest('hex');
const checkout = (items, key = crypto.randomUUID()) => ({
  idempotencyKey: key, items, customer: { name: 'Var Buyer', email: 'var@example.com', phone: '9999999999' },
  address: { line1: '12 Test Road', city: 'Delhi', state: 'Delhi', pincode: '110019' },
});
const row = async (sql, p) => (await query(sql, p)).rows[0];
let product; let vA; let vB; let plain; let catId;

test.after(async () => { server.close(); await pool.end(); });

test('setup', async () => {
  await query(`INSERT INTO users (name,email,password_hash,role) VALUES ('Admin','admin@example.com',$1,'admin')`, [await bcrypt.hash('AdminPass!12345', 10)]);
  assert.equal((await admin('POST', '/admin/login', { email: 'admin@example.com', password: 'AdminPass!12345' })).status, 200);
  assert.equal((await buyer('POST', '/auth/register', { name: 'Var Buyer', email: 'var@example.com', phone: '9876543210', password: 'password123' })).status, 201);
  catId = (await admin('POST', '/admin/categories', { name: 'Laptops' })).body.category.id;
});

test('admin creates a product with options; product price/stock follow the options', async () => {
  const base = { categoryId: catId, title: 'Dell Latitude 5300 Variant Test', brand: 'Dell', description: 'd', specs: { Display: '13.3-inch', RAM: '8 GB' }, isActive: true };
  const a = { label: '8 GB / 256 GB SSD', price: 30000, stock: 2, isActive: true, specs: { RAM: '8 GB', Storage: '256 GB SSD' } };
  const b = { label: '16 GB / 512 GB SSD', price: 38000.5, stock: 1, isActive: true, specs: { RAM: '16 GB', Storage: '512 GB SSD' } };
  assert.equal((await admin('POST', '/admin/products', base)).status, 400, 'no price and no options is invalid');
  assert.equal((await admin('POST', '/admin/products', { ...base, variants: [a, { ...b, label: '8 gb / 256 gb ssd' }] })).status, 400, 'duplicate option names');
  const r = await admin('POST', '/admin/products', { ...base, variants: [a, b] });
  assert.equal(r.status, 201); product = r.body.product;
  assert.equal(product.price, 30000); assert.equal(product.stock, 3, 'stock = total of options');
  assert.equal(product.variants.length, 2); [vA, vB] = product.variants;
  plain = (await admin('POST', '/admin/products', { categoryId: catId, title: 'Plain Laptop No Options', description: 'd', specs: {}, price: 5000, stock: 4 })).body.product;
});

test('storefront: options, "from" price, specs per option', async () => {
  const list = (await anon('GET', '/products')).body.products.find((p) => p.id === product.id);
  assert.equal(list.price, 30000); assert.equal(list.variantCount, 2); assert.equal(list.inStock, true);
  const d = (await anon('GET', `/products/${product.slug}`)).body.product;
  assert.deepEqual(d.variants.map((v) => [v.label, v.price, v.stock, v.inStock]), [['8 GB / 256 GB SSD', 30000, 2, true], ['16 GB / 512 GB SSD', 38000.5, 1, true]]);
  assert.deepEqual(d.variants[1].specs, { RAM: '16 GB', Storage: '512 GB SSD' });
  assert.equal((await anon('GET', `/products/${plain.slug}`)).body.product.variants.length, 0);
  assert.equal((await anon('GET', '/products?sort=price_asc')).body.products[0].id, plain.id, 'sorting uses the cheapest option');
});

test('checkout: an option is required and is priced and reserved on the server', async () => {
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: product.id, quantity: 1 }]))).status, 400, 'option missing');
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: product.id, variantId: 99999, quantity: 1 }]))).status, 400, 'unknown option');
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: plain.id, variantId: vA.id, quantity: 1 }]))).status, 400, 'option of another product');
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: product.id, variantId: vB.id, quantity: 2 }]))).status, 409, 'more than the option has');

  const key = crypto.randomUUID();
  const body = { ...checkout([{ productId: product.id, variantId: vB.id, quantity: 1 }], key), price: 1 };
  const o = await buyer('POST', '/orders/checkout', body);
  assert.equal(o.status, 201); assert.equal(o.body.amount, 3800050, 'price comes from the chosen option (38000.50)');
  assert.equal((await row('SELECT stock FROM product_variants WHERE id=$1', [vB.id])).stock, 0);
  assert.equal((await row('SELECT stock, price FROM products WHERE id=$1', [product.id])).stock, 2, 'product stock re-synced');
  const again = await buyer('POST', '/orders/checkout', body);
  assert.equal(again.body.razorpayOrderId, o.body.razorpayOrderId, 'same key = same order'); assert.equal((await row('SELECT stock FROM product_variants WHERE id=$1', [vB.id])).stock, 0);
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: product.id, variantId: vB.id, quantity: 1 }]))).status, 409, 'sold out option');
  const w = (await anon('GET', `/products/${product.slug}`)).body.product;
  assert.equal(w.variants[1].inStock, false); assert.equal(w.inStock, true, 'product still in stock through the other option');
  test.o1 = o.body;
});

test('order records the option; payment verification works; history shows it', async () => {
  const o = test.o1; const pay = 'pay_V1';
  const sig = hmac('test_key_secret', `${o.razorpayOrderId}|${pay}`);
  const v = await buyer('POST', '/payments/verify', { razorpay_order_id: o.razorpayOrderId, razorpay_payment_id: pay, razorpay_signature: sig });
  assert.equal(v.status, 200); assert.equal(v.body.order.paymentStatus, 'paid');
  const mine = (await buyer('GET', '/orders/mine')).body.orders[0];
  assert.equal(mine.items[0].variant, '16 GB / 512 GB SSD'); assert.equal(mine.items[0].price, 38000.5); assert.equal(mine.total, 38000.5);
  const adminView = (await admin('GET', `/admin/orders/${o.orderId}`)).body.order; assert.equal(adminView.items[0].variant, '16 GB / 512 GB SSD');
});

test('cancelling an unpaid order gives the option its stock back', async () => {
  const o = (await buyer('POST', '/orders/checkout', checkout([{ productId: product.id, variantId: vA.id, quantity: 2 }]))).body;
  assert.equal((await row('SELECT stock FROM product_variants WHERE id=$1', [vA.id])).stock, 0);
  assert.equal((await row('SELECT stock FROM products WHERE id=$1', [product.id])).stock, 0);
  assert.equal((await admin('PATCH', `/admin/orders/${o.orderId}`, { status: 'cancelled' })).status, 200);
  assert.equal((await row('SELECT stock FROM product_variants WHERE id=$1', [vA.id])).stock, 2);
  assert.equal((await row('SELECT stock FROM products WHERE id=$1', [product.id])).stock, 2);
});

test('expiry and late payment work per option', async () => {
  const o = (await buyer('POST', '/orders/checkout', checkout([{ productId: product.id, variantId: vA.id, quantity: 1 }]))).body;
  await query(`UPDATE orders SET created_at = now() - interval '2 hours' WHERE id=$1`, [o.orderId]);
  await expireStaleOrders();
  assert.equal((await row('SELECT stock FROM product_variants WHERE id=$1', [vA.id])).stock, 2, 'expired order released its option stock');
  await query('UPDATE product_variants SET stock = 0 WHERE id=$1', [vA.id]); // sold out meanwhile
  const sig = hmac('test_key_secret', `${o.razorpayOrderId}|pay_LATE`);
  const r = await buyer('POST', '/payments/verify', { razorpay_order_id: o.razorpayOrderId, razorpay_payment_id: 'pay_LATE', razorpay_signature: sig });
  assert.equal(r.body.order.status, 'needs_review'); assert.equal((await row('SELECT stock FROM product_variants WHERE id=$1', [vA.id])).stock, 0);
  await query('UPDATE product_variants SET stock = 2 WHERE id=$1', [vA.id]);
});

test('admin edits options: rename, reprice, hide, remove; old orders keep their label', async () => {
  const put = (variants, extra = {}) => admin('PUT', `/admin/products/${product.id}`, { categoryId: catId, title: product.title, brand: 'Dell', description: 'd', specs: {}, isActive: true, variants, ...extra });
  const keepA = { id: vA.id, label: '8 GB / 256 GB (Refurbished)', price: 31000, stock: 5, isActive: true, specs: {} };
  const keepB = { id: vB.id, label: '16 GB / 512 GB SSD', price: 38000.5, stock: 3, isActive: false, specs: {} };
  let r = await put([keepA, keepB]);
  assert.equal(r.status, 200); assert.equal(r.body.product.price, 31000, 'cheapest visible option'); assert.equal(r.body.product.stock, 5, 'hidden option is not counted');
  assert.deepEqual((await anon('GET', `/products/${product.slug}`)).body.product.variants.map((v) => v.label), ['8 GB / 256 GB (Refurbished)'], 'hidden options are not public');
  assert.equal((await put([{ ...keepA, label: 'x' }, { ...keepB, label: 'X' }])).status, 400, 'duplicate names');
  r = await put([{ ...keepB, isActive: true, label: '8 GB / 256 GB (Refurbished)' }, { ...keepA, label: '16 GB / 512 GB SSD' }]);
  assert.equal(r.status, 200, 'names can be swapped between options');
  r = await put([{ ...keepA, label: 'Only option', price: 32000 }]); // option B (with a paid order) is removed
  assert.equal(r.body.product.variants.length, 1);
  const old = (await admin('GET', '/admin/orders?paymentStatus=paid')).body.orders.find((x) => x.items[0].variant === '16 GB / 512 GB SSD');
  assert.ok(old, 'the paid order still shows the option it was bought with');
  assert.equal((await admin('PATCH', `/admin/products/${product.id}/stock`, { stock: 9 })).status, 400, 'stock of a product with options is edited per option');
  const low = (await admin('GET', '/admin/stats')).body.lowStock; assert.ok(Array.isArray(low));
  r = await put([], { price: 12345, stock: 7 });
  assert.equal(r.status, 200); assert.equal(r.body.product.variants.length, 0); assert.equal(r.body.product.price, 12345);
  assert.equal((await anon('GET', `/products/${product.slug}`)).body.product.variants.length, 0, 'back to a simple product');
});

test('a product can be re-saved without touching its options', async () => {
  const keep = await admin('PUT', `/admin/products/${plain.id}`, { categoryId: catId, title: 'Plain Laptop Renamed', description: 'd', specs: {}, price: 5100, stock: 4, isActive: true });
  assert.equal(keep.status, 200); assert.equal(keep.body.product.price, 5100);
});

test('products without a price or stock are visible but cannot be ordered', async () => {
  const mk = (title, price, stock) => admin('POST', '/admin/products', { categoryId: catId, title, description: 'Listed from the model list.', specs: {}, price, stock, isActive: true });
  const noPrice = (await mk('Unpriced Model Alpha', 0, 5)).body.product;
  const noStock = (await mk('Out Of Stock Model Beta', 9999, 0)).body.product;
  const neither = (await mk('Bare Model Gamma', 0, 0)).body.product;
  const list = (await anon('GET', '/products?limit=48')).body.products.map((p) => p.slug);
  for (const p of [noPrice, noStock, neither]) assert.ok(list.includes(p.slug), `${p.title} must be listed`);
  for (const p of [noPrice, noStock, neither]) assert.equal((await anon('GET', `/products/${p.slug}`)).status, 200, `${p.title} has a page`);
  assert.equal((await anon('GET', `/products/${neither.slug}`)).body.product.inStock, false);
  const refuse = await buyer('POST', '/orders/checkout', checkout([{ productId: noPrice.id, quantity: 1 }])); assert.equal(refuse.status, 400); assert.match(refuse.body.error, /no online price/);
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: plain.id, quantity: 1 }, { productId: neither.id, quantity: 1 }]))).status, 400);
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: noStock.id, quantity: 1 }]))).status, 409, 'out of stock');
  const asc = (await anon('GET', '/products?sort=price_asc&limit=48')).body.products;
  assert.ok(asc.findIndex((p) => p.id === neither.id) > asc.findIndex((p) => p.id === plain.id), 'unpriced items sort last');
  assert.ok(!(await anon('GET', '/products?maxPrice=100000&limit=48')).body.products.some((p) => p.id === noPrice.id), 'price filter ignores unpriced items');
  assert.equal((await row('SELECT stock FROM products WHERE id=$1', [noPrice.id])).stock, 5, 'nothing was reserved');
});

test('an option without a price is visible as "Price on request" and cannot be bought', async () => {
  const mk = (variants) => admin('POST', '/admin/products', { categoryId: catId, title: `Mixed Options ${variants.length}`, description: 'd', specs: {}, isActive: true, variants });
  const r = await mk([{ label: '8 GB / 256 GB SSD', price: 0, stock: 3, isActive: true, specs: {} }, { label: '16 GB / 512 GB SSD', price: 1000, stock: 2, isActive: true, specs: {} }]);
  assert.equal(r.status, 201); const p = r.body.product;
  assert.equal(p.price, 1000, 'product price = cheapest PRICED option'); assert.equal(p.stock, 5);
  const pub = (await anon('GET', `/products/${p.slug}`)).body.product;
  assert.deepEqual(pub.variants.map((v) => [v.label, v.price]), [['8 GB / 256 GB SSD', 0], ['16 GB / 512 GB SSD', 1000]], 'both options are shown');
  const [free, paid] = pub.variants;
  const refuse = await buyer('POST', '/orders/checkout', checkout([{ productId: p.id, variantId: free.id, quantity: 1 }]));
  assert.equal(refuse.status, 400); assert.match(refuse.body.error, /no online price/);
  assert.equal((await buyer('POST', '/orders/checkout', checkout([{ productId: p.id, variantId: paid.id, quantity: 1 }]))).status, 201);
  const none = (await mk([{ label: 'Only config', price: 0, stock: 0, isActive: true, specs: {} }, { label: 'Other config', price: 0, stock: 0, isActive: true, specs: {} }])).body.product;
  assert.equal(none.price, 0, 'all options unpriced = the product is "Price on request"');
  assert.equal((await anon('GET', `/products/${none.slug}`)).body.product.variants.length, 2);
});
