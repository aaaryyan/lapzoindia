import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query, withTx } from '../config/db.js';
import { validate } from '../middleware/validate.js';
import { requireAdmin, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { AppError, asyncHandler, slugify, uniqueSlug } from '../lib/utils.js';
import { upload, hasImageSignature, removeUploadedFile } from '../lib/upload.js';
import { fetchOrders, releaseStock } from '../services/orders.js';
import fs from 'fs';
import { processImage } from '../lib/images.js';
import { clearSitemapCache } from './seo.js';
import { syncProductFromVariants } from '../services/variants.js';

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many attempts, try again later' } });
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 12);
const adminUser = (u) => ({ id: u.id, name: u.name, email: u.email });

/* ---------- Auth ---------- */
router.post('/login', loginLimiter,
  validate(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) })),
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM users WHERE lower(email)=$1', [req.body.email]);
    const user = rows[0];
    const ok = await bcrypt.compare(req.body.password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok || user.role !== 'admin') throw new AppError(401, 'Invalid credentials');
    setAuthCookie(res, 'admin', user);
    res.json({ user: adminUser(user) });
  }));
router.post('/logout', (_req, res) => { clearAuthCookie(res, 'admin'); res.json({ ok: true }); });

// Everything below requires an admin session
router.use(requireAdmin);
router.use((req, res, next) => { if (req.method !== 'GET') res.on('finish', clearSitemapCache); next(); }); // keep sitemap.xml current
router.get('/me', (req, res) => res.json({ user: adminUser(req.user) }));

/* ---------- Dashboard ---------- */
router.get('/stats', asyncHandler(async (_req, res) => {
  const [s] = (await query(`SELECT
    (SELECT COALESCE(SUM(total),0) FROM orders WHERE payment_status='paid') AS revenue,
    (SELECT COUNT(*) FROM orders WHERE payment_status='paid') AS paid_orders,
    (SELECT COUNT(*) FROM orders WHERE status IN ('confirmed','processing')) AS to_fulfil,
    (SELECT COUNT(*) FROM orders WHERE status='needs_review') AS needs_review,
    (SELECT COUNT(*) FROM users WHERE role='customer') AS customers,
    (SELECT COUNT(*) FROM products WHERE is_active) AS products,
    (SELECT COUNT(*) FROM contact_messages WHERE status='new') AS new_messages`)).rows;
  const low = await query(
    `SELECT p.id, p.title, p.stock FROM products p WHERE p.is_active AND p.stock <= 3
       AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active)
     UNION ALL
     SELECT p.id, p.title || ' (' || v.label || ')', v.stock FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE p.is_active AND v.is_active AND v.stock <= 3
     ORDER BY stock, title LIMIT 10`);
  res.json({
    revenue: s.revenue, paidOrders: s.paid_orders, toFulfil: s.to_fulfil, needsReview: s.needs_review,
    customers: s.customers, products: s.products, newMessages: s.new_messages, lowStock: low.rows,
  });
}));

/* ---------- Orders ---------- */
const STATUSES = ['pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'needs_review'];

router.get('/orders', asyncHandler(async (req, res) => {
  const where = []; const params = [];
  if (STATUSES.includes(req.query.status)) { params.push(req.query.status); where.push(`o.status=$${params.length}`); }
  if (['pending', 'paid', 'failed', 'refunded'].includes(req.query.paymentStatus)) {
    params.push(req.query.paymentStatus); where.push(`o.payment_status=$${params.length}`);
  }
  if (req.query.q) {
    params.push(`%${String(req.query.q).slice(0, 80)}%`);
    where.push(`(o.customer_name ILIKE $${params.length} OR o.customer_email ILIKE $${params.length} OR o.customer_phone ILIKE $${params.length} OR o.razorpay_order_id ILIKE $${params.length} OR ('LZ-' || lpad(o.id::text,5,'0')) ILIKE $${params.length})`);
  }
  res.json({ orders: await fetchOrders(where.length ? `WHERE ${where.join(' AND ')}` : '', params, { admin: true, limit: 200 }) });
}));

router.get('/orders/:id(\\d+)', asyncHandler(async (req, res) => {
  const [order] = await fetchOrders('WHERE o.id=$1', [req.params.id], { admin: true });
  if (!order) throw new AppError(404, 'Order not found');
  const pays = await query('SELECT razorpay_payment_id,amount,status,source,created_at FROM payments WHERE order_id=$1 ORDER BY id', [req.params.id]);
  res.json({ order, payments: pays.rows });
}));

const orderUpdate = z.object({
  status: z.enum(STATUSES).optional(),
  paymentStatus: z.enum(['refunded']).optional(), // 'paid' is only ever set by Razorpay verification
  adminNote: z.string().trim().max(500).optional(),
});

router.patch('/orders/:id(\\d+)', validate(orderUpdate), asyncHandler(async (req, res) => {
  const { status, paymentStatus, adminNote } = req.body;
  await withTx(async (c) => {
    const { rows } = await c.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [req.params.id]);
    const o = rows[0];
    if (!o) throw new AppError(404, 'Order not found');

    if (status && status !== o.status) {
      if (o.status === 'cancelled') throw new AppError(400, 'A cancelled order cannot be reopened');
      if (o.payment_status !== 'paid' && !['pending_payment', 'cancelled'].includes(status)) {
        throw new AppError(400, 'Order must be paid before it can be fulfilled');
      }
      if (status === 'cancelled' && o.status !== 'needs_review') await releaseStock(c, o.id); // needs_review holds no stock
    }
    if (paymentStatus === 'refunded' && o.payment_status !== 'paid') {
      throw new AppError(400, 'Only paid orders can be marked refunded');
    }
    await c.query(
      `UPDATE orders SET status=COALESCE($2,status), payment_status=COALESCE($3,payment_status),
         admin_note=COALESCE($4,admin_note), updated_at=now() WHERE id=$1`,
      [o.id, status ?? null, paymentStatus ?? null, adminNote ?? null]);
  });
  const [order] = await fetchOrders('WHERE o.id=$1', [req.params.id], { admin: true });
  res.json({ order });
}));

/* ---------- Contact messages ---------- */
router.get('/messages', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT id,name,email,phone,subject,message,status,email_status,email_error,created_at FROM contact_messages ORDER BY (status='new') DESC, created_at DESC LIMIT 300`);
  res.json({ messages: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, phone: r.phone, subject: r.subject, message: r.message,
    status: r.status, emailStatus: r.email_status, emailError: r.email_error, createdAt: r.created_at })) });
}));
router.patch('/messages/:id(\\d+)', validate(z.object({ status: z.enum(['new', 'handled']) })), asyncHandler(async (req, res) => {
  const r = await query('UPDATE contact_messages SET status=$1 WHERE id=$2 RETURNING id,status', [req.body.status, req.params.id]);
  if (!r.rowCount) throw new AppError(404, 'Message not found');
  res.json(r.rows[0]);
}));

/* ---------- Customers ---------- */
router.get('/customers', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT u.id,u.name,u.email,u.phone,u.created_at,
       COUNT(o.id) FILTER (WHERE o.payment_status='paid') AS paid_orders,
       COALESCE(SUM(o.total) FILTER (WHERE o.payment_status='paid'),0) AS total_spent
     FROM users u LEFT JOIN orders o ON o.user_id=u.id WHERE u.role='customer'
     GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`);
  res.json({ customers: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, phone: r.phone,
    joinedAt: r.created_at, paidOrders: r.paid_orders, totalSpent: r.total_spent })) });
}));

/* ---------- Categories ---------- */
const categorySchema = z.object({ name: z.string().trim().min(2).max(60) });

router.get('/categories', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT c.id,c.name,c.slug,COUNT(p.id) AS product_count FROM categories c
     LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id ORDER BY c.name`);
  res.json({ categories: rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, productCount: r.product_count })) });
}));
router.post('/categories', validate(categorySchema), asyncHandler(async (req, res) => {
  const { rows } = await query('INSERT INTO categories (name,slug) VALUES ($1,$2) RETURNING id,name,slug',
    [req.body.name, slugify(req.body.name)]);
  res.status(201).json({ category: rows[0] });
}));
router.put('/categories/:id(\\d+)', validate(categorySchema), asyncHandler(async (req, res) => {
  const { rows } = await query('UPDATE categories SET name=$1, slug=$2 WHERE id=$3 RETURNING id,name,slug',
    [req.body.name, slugify(req.body.name), req.params.id]);
  if (!rows[0]) throw new AppError(404, 'Category not found');
  res.json({ category: rows[0] });
}));
router.delete('/categories/:id(\\d+)', asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM categories WHERE id=$1', [req.params.id]); // products become uncategorised
  if (!r.rowCount) throw new AppError(404, 'Category not found');
  res.json({ ok: true });
}));

/* ---------- Products ---------- */
const specsSchema = z.record(z.string().trim().min(1).max(60), z.string().trim().max(300)).refine((o) => Object.keys(o).length <= 40, 'Too many specs').default({});
const variantSchema = z.object({
  id: z.number().int().positive().optional(),
  label: z.string().trim().min(1, 'Give each option a name').max(80),
  price: z.number().min(0).max(10_000_000),
  stock: z.number().int().min(0).max(100_000),
  isActive: z.boolean().default(true),
  specs: specsSchema,
});
const productSchema = z.object({
  categoryId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(3).max(200),
  brand: z.string().trim().max(80).optional().nullable(),
  model: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(8000).default(''),
  specs: specsSchema,
  price: z.number().min(0).max(10_000_000).optional(),
  stock: z.number().int().min(0).max(100_000).optional(),
  isActive: z.boolean().default(true),
  variants: z.array(variantSchema).max(20).optional(), // omit = leave variants unchanged; [] = remove them all
}).superRefine((b, ctx) => {
  if (b.variants?.length) {
    const seen = new Set();
    b.variants.forEach((v, i) => {
      const k = v.label.toLowerCase();
      if (seen.has(k)) ctx.addIssue({ code: 'custom', path: ['variants', i, 'label'], message: 'Two options have the same name' });
      seen.add(k);
    });
  } else {
    if (b.price === undefined) ctx.addIssue({ code: 'custom', path: ['price'], message: 'Required' });
    if (b.stock === undefined) ctx.addIssue({ code: 'custom', path: ['stock'], message: 'Required' });
  }
});

const adminProduct = (p) => ({
  id: p.id, slug: p.slug, title: p.title, brand: p.brand, model: p.model, description: p.description,
  specs: p.specs, price: p.price, stock: p.stock, isActive: p.is_active,
  category: p.category_id ? { id: p.category_id, name: p.category_name } : null,
  images: p.images || [], variants: p.variants || [],
});

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name,
    COALESCE((SELECT json_agg(json_build_object('id',i.id,'url',i.url) ORDER BY i.position,i.id)
              FROM product_images i WHERE i.product_id=p.id), '[]') AS images,
    COALESCE((SELECT json_agg(json_build_object('id',v.id,'label',v.label,'price',v.price,'stock',v.stock,'isActive',v.is_active,'specs',v.specs) ORDER BY v.position,v.id)
              FROM product_variants v WHERE v.product_id=p.id), '[]') AS variants
  FROM products p LEFT JOIN categories c ON c.id=p.category_id`;

router.get('/products', asyncHandler(async (_req, res) => {
  const { rows } = await query(`${PRODUCT_SELECT} ORDER BY p.created_at DESC`);
  res.json({ products: rows.map(adminProduct) });
}));
router.get('/products/:id(\\d+)', asyncHandler(async (req, res) => {
  const { rows } = await query(`${PRODUCT_SELECT} WHERE p.id=$1`, [req.params.id]);
  if (!rows[0]) throw new AppError(404, 'Product not found');
  res.json({ product: adminProduct(rows[0]) });
}));
// Replaces a product's variants with the submitted list (keeps ids so orders and carts stay linked)
async function saveVariants(c, productId, list) {
  const { rows } = await c.query('SELECT id FROM product_variants WHERE product_id=$1', [productId]);
  const existing = new Set(rows.map((r) => r.id));
  if (list.some((v) => v.id && !existing.has(v.id))) throw new AppError(400, 'Unknown option for this product');
  const keep = list.filter((v) => v.id).map((v) => v.id);
  await c.query('DELETE FROM product_variants WHERE product_id=$1 AND NOT (id = ANY($2::int[]))', [productId, keep]);
  await c.query(`UPDATE product_variants SET label = '__tmp_' || id WHERE product_id=$1`, [productId]); // avoids name clashes while renaming
  for (const [i, v] of list.entries()) {
    if (v.id) {
      await c.query('UPDATE product_variants SET label=$2,price=$3,stock=$4,specs=$5,position=$6,is_active=$7,updated_at=now() WHERE id=$1',
        [v.id, v.label, v.price, v.stock, JSON.stringify(v.specs), i, v.isActive]);
    } else {
      await c.query('INSERT INTO product_variants (product_id,label,price,stock,specs,position,is_active) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [productId, v.label, v.price, v.stock, JSON.stringify(v.specs), i, v.isActive]);
    }
  }
  await syncProductFromVariants(c, productId); // product price = cheapest option, stock = total of options
}

router.post('/products', validate(productSchema), asyncHandler(async (req, res) => {
  const b = req.body;
  const id = await withTx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO products (category_id,title,slug,brand,model,description,specs,price,stock,is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [b.categoryId ?? null, b.title, uniqueSlug(b.title), b.brand ?? null, b.model ?? null, b.description,
        JSON.stringify(b.specs), b.price ?? 0, b.stock ?? 0, b.isActive]);
    if (b.variants?.length) await saveVariants(c, rows[0].id, b.variants);
    return rows[0].id;
  });
  const full = await query(`${PRODUCT_SELECT} WHERE p.id=$1`, [id]);
  res.status(201).json({ product: adminProduct(full.rows[0]) });
}));
router.put('/products/:id(\\d+)', validate(productSchema), asyncHandler(async (req, res) => {
  const b = req.body;
  await withTx(async (c) => {
    const r = await c.query(
      `UPDATE products SET category_id=$1,title=$2,brand=$3,model=$4,description=$5,specs=$6,price=COALESCE($7,price),stock=COALESCE($8,stock),
         is_active=$9,updated_at=now() WHERE id=$10 RETURNING id`,
      [b.categoryId ?? null, b.title, b.brand ?? null, b.model ?? null, b.description, JSON.stringify(b.specs),
        b.price ?? null, b.stock ?? null, b.isActive, req.params.id]);
    if (!r.rowCount) throw new AppError(404, 'Product not found');
    if (b.variants) await saveVariants(c, Number(req.params.id), b.variants);
  });
  const full = await query(`${PRODUCT_SELECT} WHERE p.id=$1`, [req.params.id]);
  res.json({ product: adminProduct(full.rows[0]) });
}));
router.patch('/products/:id(\\d+)/stock', validate(z.object({ stock: z.number().int().min(0).max(100_000) })),
  asyncHandler(async (req, res) => {
    const hasOptions = await query('SELECT 1 FROM product_variants v WHERE v.product_id=$1 AND v.is_active LIMIT 1', [req.params.id]);
    if (hasOptions.rowCount) throw new AppError(400, 'This product has options. Change the stock of each option in the product page.');
    const r = await query('UPDATE products SET stock=$1, updated_at=now() WHERE id=$2 RETURNING id,stock', [req.body.stock, req.params.id]);
    if (!r.rowCount) throw new AppError(404, 'Product not found');
    res.json(r.rows[0]);
  }));
router.delete('/products/:id(\\d+)', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT url FROM product_images WHERE product_id=$1', [req.params.id]);
  const r = await query('DELETE FROM products WHERE id=$1', [req.params.id]); // order history keeps its own snapshot
  if (!r.rowCount) throw new AppError(404, 'Product not found');
  rows.forEach((i) => removeUploadedFile(i.url));
  res.json({ ok: true });
}));

/* ---------- Product images ---------- */
router.post('/products/:id(\\d+)/images', upload.array('images', 8), asyncHandler(async (req, res) => {
  const files = req.files || [];
  const discard = () => files.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
  const exists = await query('SELECT 1 FROM products WHERE id=$1', [req.params.id]);
  if (!exists.rowCount) { discard(); throw new AppError(404, 'Product not found'); }
  if (!files.length) throw new AppError(400, 'No images uploaded');
  if (!files.every((f) => hasImageSignature(f.path))) { discard(); throw new AppError(400, 'File is not a valid image'); }
  try { for (const f of files) await processImage(f.path); } // re-encode + WebP copies; fails for corrupt images
  catch { discard(); throw new AppError(400, 'One of the files could not be processed as an image'); }

  const { rows: [{ next }] } = await query('SELECT COALESCE(MAX(position),-1)+1 AS next FROM product_images WHERE product_id=$1', [req.params.id]);
  const added = [];
  for (const [idx, f] of files.entries()) {
    const url = `/uploads/${f.filename}`;
    const r = await query('INSERT INTO product_images (product_id,url,position) VALUES ($1,$2,$3) RETURNING id,url', [req.params.id, url, next + idx]);
    added.push(r.rows[0]);
  }
  res.status(201).json({ images: added });
}));
router.put('/products/:id(\\d+)/images/order', validate(z.object({ ids: z.array(z.number().int()).min(1).max(50) })),
  asyncHandler(async (req, res) => {
    await withTx(async (c) => {
      for (const [pos, id] of req.body.ids.entries()) {
        await c.query('UPDATE product_images SET position=$1 WHERE id=$2 AND product_id=$3', [pos, id, req.params.id]);
      }
    });
    res.json({ ok: true });
  }));
router.delete('/images/:id(\\d+)', asyncHandler(async (req, res) => {
  const { rows } = await query('DELETE FROM product_images WHERE id=$1 RETURNING url', [req.params.id]);
  if (!rows[0]) throw new AppError(404, 'Image not found');
  removeUploadedFile(rows[0].url);
  res.json({ ok: true });
}));

export default router;
