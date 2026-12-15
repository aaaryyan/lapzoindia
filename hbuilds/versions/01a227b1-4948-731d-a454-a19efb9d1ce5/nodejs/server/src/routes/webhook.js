import { query } from '../config/db.js';
import { verifyWebhookSignature } from '../services/razorpay.js';
import { markOrderPaid } from '../services/payments.js';

// Mounted with express.raw() so the signature is computed on the exact bytes Razorpay sent.
// Configure in Razorpay Dashboard: URL = https://YOUR_DOMAIN/api/payments/webhook
// Events: payment.captured, order.paid, payment.failed
export async function razorpayWebhook(req, res) {
  try {
    const signature = req.get('x-razorpay-signature');
    const raw = req.body;
    if (!Buffer.isBuffer(raw) || !verifyWebhookSignature(raw, signature)) {
      return res.status(400).json({ error: 'Invalid signature' });
    }
    const event = JSON.parse(raw.toString('utf8'));
    const eventId = req.get('x-razorpay-event-id') || `${event.event}:${event.payload?.payment?.entity?.id}`;

    const fresh = await query(
      'INSERT INTO webhook_events (event_id,event_type) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING event_id',
      [eventId, event.event]);
    if (!fresh.rowCount) return res.json({ ok: true, duplicate: true });

    const payment = event.payload?.payment?.entity;
    if ((event.event === 'payment.captured' || event.event === 'order.paid') && payment?.order_id) {
      try {
        await markOrderPaid({
          razorpayOrderId: payment.order_id, paymentId: payment.id, paidPaise: payment.amount, source: 'webhook',
        });
      } catch (e) {
        // Let Razorpay retry on transient errors; forget the dedupe row so the retry is processed
        await query('DELETE FROM webhook_events WHERE event_id=$1', [eventId]);
        throw e;
      }
    } else if (event.event === 'payment.failed' && payment?.order_id) {
      // Customer may retry on the same Razorpay order, so we only log the failed attempt.
      await query(
        `INSERT INTO payments (order_id,razorpay_order_id,razorpay_payment_id,amount,status,source)
         SELECT id,$1,$2,total,'failed','webhook' FROM orders WHERE razorpay_order_id=$1
         ON CONFLICT (razorpay_payment_id) DO NOTHING`, [payment.order_id, payment.id]);
    }
    res.json({ ok: true });
  } catch (e) {
    console.error('Webhook error:', e.message);
    res.status(e.status && e.status < 500 ? 200 : 500).json({ error: 'Webhook processing failed' });
  }
}
