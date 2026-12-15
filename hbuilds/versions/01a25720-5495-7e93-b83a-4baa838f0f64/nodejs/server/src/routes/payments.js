import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../lib/utils.js';
import { verifyCheckoutSignature } from '../services/razorpay.js';
import { markOrderPaid } from '../services/payments.js';
import { fetchOrders } from '../services/orders.js';

const router = Router();

const verifySchema = z.object({
  razorpay_order_id: z.string().min(5).max(64),
  razorpay_payment_id: z.string().min(5).max(64),
  razorpay_signature: z.string().min(10).max(128),
});

// Called by the browser after Razorpay checkout succeeds. The signature is verified on the
// server; the frontend's claim of "success" alone is never enough.
router.post('/verify', requireAuth, validate(verifySchema), asyncHandler(async (req, res) => {
  const { razorpay_order_id: rpOrder, razorpay_payment_id: rpPayment, razorpay_signature: sig } = req.body;

  const { rows } = await query('SELECT id FROM orders WHERE razorpay_order_id=$1 AND user_id=$2', [rpOrder, req.user.id]);
  if (!rows[0]) throw new AppError(404, 'Order not found');
  if (!verifyCheckoutSignature(rpOrder, rpPayment, sig)) throw new AppError(400, 'Payment verification failed');

  await markOrderPaid({ razorpayOrderId: rpOrder, paymentId: rpPayment, signature: sig, source: 'verify' });
  const [order] = await fetchOrders('WHERE o.id=$1', [rows[0].id]);
  res.json({ order });
}));

export default router;
