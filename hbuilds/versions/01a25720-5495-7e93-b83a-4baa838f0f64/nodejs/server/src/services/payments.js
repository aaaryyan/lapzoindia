import { withTx } from '../config/db.js';
import { AppError } from '../lib/utils.js';
import { reserveStock } from './orders.js';

/**
 * Idempotently marks an order as paid. Safe to call from both the
 * checkout-verify endpoint and the webhook (whichever arrives first wins).
 * `paidPaise` (optional) is checked against the order total.
 */
export async function markOrderPaid({ razorpayOrderId, paymentId, signature = null, paidPaise = null, source }) {
  return withTx(async (c) => {
    const { rows } = await c.query('SELECT * FROM orders WHERE razorpay_order_id=$1 FOR UPDATE', [razorpayOrderId]);
    const order = rows[0];
    if (!order) throw new AppError(404, 'Order not found');

    if (paidPaise !== null && Math.round(order.total * 100) !== Number(paidPaise)) {
      throw new AppError(400, 'Paid amount does not match order total');
    }
    if (order.payment_status === 'paid') return { order, alreadyPaid: true };

    let status = 'confirmed';
    if (order.status === 'cancelled') {
      // Order expired and stock was released before payment landed: try to re-reserve.
      await c.query('SAVEPOINT reserve');
      const ok = await reserveStock(c, order.id);
      if (!ok) {
        await c.query('ROLLBACK TO SAVEPOINT reserve'); // undo any partial decrements
        status = 'needs_review'; // paid but out of stock -> admin must refund/resolve
      }
    }

    await c.query(
      `INSERT INTO payments (order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature, amount, status, source)
       VALUES ($1,$2,$3,$4,$5,'captured',$6)
       ON CONFLICT (razorpay_payment_id) DO UPDATE SET status='captured'`,
      [order.id, razorpayOrderId, paymentId, signature, order.total, source]
    );
    const upd = await c.query(
      `UPDATE orders SET payment_status='paid', status=$2, razorpay_payment_id=$3, paid_at=now(), updated_at=now()
       WHERE id=$1 RETURNING *`,
      [order.id, status, paymentId]
    );
    return { order: upd.rows[0], alreadyPaid: false };
  });
}
