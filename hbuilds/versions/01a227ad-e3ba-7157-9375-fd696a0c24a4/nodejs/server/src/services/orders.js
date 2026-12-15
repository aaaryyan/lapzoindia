import { query } from '../config/db.js';
import { syncProductFromVariants } from './variants.js';

export const ORDER_SELECT = `
  SELECT o.*, u.email AS account_email,
    COALESCE(json_agg(json_build_object(
      'productId', oi.product_id, 'title', oi.title, 'price', oi.price,
      'quantity', oi.quantity, 'image', oi.image_url, 'variant', oi.variant_label) ORDER BY oi.id)
      FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
  FROM orders o
  JOIN users u ON u.id = o.user_id
  LEFT JOIN order_items oi ON oi.order_id = o.id`;

export function mapOrder(o, { admin = false } = {}) {
  const out = {
    id: o.id,
    orderNo: `LZ-${String(o.id).padStart(5, '0')}`,
    status: o.status,
    paymentStatus: o.payment_status,
    subtotal: o.subtotal,
    shipping: o.shipping,
    total: o.total,
    customer: { name: o.customer_name, email: o.customer_email, phone: o.customer_phone },
    address: o.shipping_address,
    items: o.items,
    paidAt: o.paid_at,
    createdAt: o.created_at,
  };
  if (o.payment_status === 'pending' && o.status === 'pending_payment') out.razorpayOrderId = o.razorpay_order_id;
  if (admin) {
    out.userId = o.user_id;
    out.accountEmail = o.account_email;
    out.razorpayOrderId = o.razorpay_order_id;
    out.razorpayPaymentId = o.razorpay_payment_id;
    out.adminNote = o.admin_note;
  }
  return out;
}

export async function fetchOrders(where, params, opts = {}) {
  const { rows } = await query(
    `${ORDER_SELECT} ${where} GROUP BY o.id, u.email ORDER BY o.created_at DESC ${opts.limit ? `LIMIT ${Number(opts.limit)}` : ''}`,
    params
  );
  return rows.map((r) => mapOrder(r, opts));
}

// Give reserved stock back (call inside a transaction). Works for plain products and for variants.
export async function releaseStock(client, orderId) {
  const { rows: items } = await client.query('SELECT product_id, variant_id, quantity FROM order_items WHERE order_id=$1', [orderId]);
  const touched = new Set();
  for (const it of items) {
    if (it.variant_id) await client.query('UPDATE product_variants SET stock = stock + $1, updated_at = now() WHERE id = $2', [it.quantity, it.variant_id]);
    else if (it.product_id) await client.query('UPDATE products SET stock = stock + $1, updated_at = now() WHERE id = $2', [it.quantity, it.product_id]);
    if (it.product_id) touched.add(it.product_id);
  }
  for (const id of touched) await syncProductFromVariants(client, id);
}

// Re-reserve stock for an order that was cancelled/expired; returns true if every line could be reserved.
// (Callers wrap this in a SAVEPOINT so a partial failure is rolled back.)
export async function reserveStock(client, orderId) {
  const { rows: items } = await client.query(
    'SELECT product_id, variant_id, quantity FROM order_items WHERE order_id=$1 AND product_id IS NOT NULL', [orderId]);
  const touched = new Set();
  for (const it of items) {
    const r = it.variant_id
      ? await client.query('UPDATE product_variants SET stock = stock - $1, updated_at = now() WHERE id = $2 AND stock >= $1', [it.quantity, it.variant_id])
      : await client.query('UPDATE products SET stock = stock - $1, updated_at = now() WHERE id = $2 AND stock >= $1', [it.quantity, it.product_id]);
    if (r.rowCount === 0) return false;
    touched.add(it.product_id);
  }
  for (const id of touched) await syncProductFromVariants(client, id);
  return true;
}
