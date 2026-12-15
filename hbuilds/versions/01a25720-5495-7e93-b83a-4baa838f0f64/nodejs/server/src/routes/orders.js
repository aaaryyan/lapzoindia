import { Router } from 'express';
import { z } from 'zod';
import { query, withTx } from '../config/db.js';
import { env } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler, toPaise } from '../lib/utils.js';
import { razorpay } from '../services/razorpay.js';
import { fetchOrders } from '../services/orders.js';

const router = Router();
router.use(requireAuth);

const checkoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(10) })).min(1).max(20),
  customer: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email().max(120),
    phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid phone number'),
  }),
  address: z.object({
    line1: z.string().trim().min(3).max(150),
    line2: z.string().trim().max(150).optional().default(''),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().min(2).max(60),
    pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code'),
  }),
});

const paymentPayload = (o) => ({
  orderId: o.id,
  razorpayOrderId: o.razorpay_order_id,
  amount: toPaise(o.total),
  currency: 'INR',
  keyId: env.RAZORPAY_KEY_ID,
});

// Price/stock are always read from the database: client-sent prices are never trusted.
router.post('/checkout', validate(checkoutSchema), asyncHandler(async (req, res) => {
  const { idempotencyKey, items, customer, address } = req.body;

  // Double-click / retry protection: same key returns the same pending order
  const dup = await query('SELECT * FROM orders WHERE user_id=$1 AND idempotency_key=$2', [req.user.id, idempotencyKey]);
  if (dup.rows[0]) {
    const o = dup.rows[0];
    if (o.payment_status === 'paid') throw new AppError(409, 'This order has already been paid');
    if (o.status === 'cancelled') throw new AppError(409, 'This checkout expired, please start again');
    return res.json(paymentPayload(o));
  }

  const wanted = new Map();
  for (const i of items) wanted.set(i.productId, (wanted.get(i.productId) || 0) + i.quantity);

  const order = await withTx(async (c) => {
    const ids = [...wanted.keys()];
    const { rows: prods } = await c.query(
      `SELECT id,title,price,stock FROM products WHERE id = ANY($1::int[]) AND is_active ORDER BY id FOR UPDATE`, [ids]);
    if (prods.length !== ids.length) throw new AppError(400, 'One or more products are no longer available');

    const { rows: imgs } = await c.query(
      `SELECT DISTINCT ON (product_id) product_id, url FROM product_images
       WHERE product_id = ANY($1::int[]) ORDER BY product_id, position, id`, [ids]);
    const imgMap = new Map(imgs.map((i) => [i.product_id, i.url]));

    let subtotalPaise = 0;
    const lines = [];
    for (const p of prods) {
      const qty = wanted.get(p.id);
      if (!(Number(p.price) > 0)) throw new AppError(400, `${p.title} is not available to order online yet`);
      if (p.stock < qty) {
        throw new AppError(409, p.stock === 0 ? `${p.title} is out of stock` : `Only ${p.stock} of ${p.title} left`);
      }
      subtotalPaise += toPaise(p.price) * qty;
      lines.push({ p, qty });
    }
    const shippingPaise = toPaise(env.SHIPPING_FLAT_INR);
    const totalPaise = subtotalPaise + shippingPaise;
    if (totalPaise < 100) throw new AppError(400, 'Order total is too low');

    const { rows: [o] } = await c.query(
      `INSERT INTO orders (user_id,idempotency_key,subtotal,shipping,total,customer_name,customer_email,customer_phone,shipping_address)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [req.user.id, idempotencyKey, subtotalPaise / 100, shippingPaise / 100, totalPaise / 100,
        customer.name, customer.email, customer.phone, JSON.stringify(address)]);

    for (const { p, qty } of lines) {
      await c.query(
        `INSERT INTO order_items (order_id,product_id,title,price,quantity,image_url) VALUES ($1,$2,$3,$4,$5,$6)`,
        [o.id, p.id, p.title, p.price, qty, imgMap.get(p.id) || null]);
      await c.query('UPDATE products SET stock = stock - $1, updated_at = now() WHERE id=$2', [qty, p.id]); // reserve
    }

    // Create the Razorpay order server-side; if this fails the whole transaction rolls back
    let rp;
    try {
      rp = await razorpay.orders.create({
        amount: totalPaise, currency: 'INR', receipt: `lz_${o.id}`, notes: { order_id: String(o.id) },
      });
    } catch (e) {
      console.error('Razorpay order creation failed:', e?.error?.description || e?.message || e);
      throw new AppError(502, 'Payment gateway is unavailable, please try again shortly');
    }
    const { rows: [final] } = await c.query('UPDATE orders SET razorpay_order_id=$1 WHERE id=$2 RETURNING *', [rp.id, o.id]);
    return final;
  });

  res.status(201).json(paymentPayload(order));
}));

router.get('/mine', asyncHandler(async (req, res) => {
  res.json({ orders: await fetchOrders('WHERE o.user_id=$1', [req.user.id]) });
}));

// Re-open Razorpay checkout for an unpaid order (e.g. customer closed the popup)
router.get('/:id(\\d+)/pay', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM orders WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
  const o = rows[0];
  if (!o) throw new AppError(404, 'Order not found');
  if (o.payment_status !== 'pending' || o.status !== 'pending_payment') throw new AppError(409, 'This order can no longer be paid');
  res.json(paymentPayload(o));
}));

router.get('/:id(\\d+)', asyncHandler(async (req, res) => {
  const [order] = await fetchOrders('WHERE o.id=$1 AND o.user_id=$2', [req.params.id, req.user.id]);
  if (!order) throw new AppError(404, 'Order not found');
  res.json({ order });
}));

export default router;
