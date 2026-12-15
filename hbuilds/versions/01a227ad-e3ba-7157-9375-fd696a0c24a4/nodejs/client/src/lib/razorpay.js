import { api } from '../api/client.js';

function loadScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment gateway. Check your connection and try again.'));
    document.body.appendChild(s);
  });
}

/**
 * Opens Razorpay checkout for a server-created order. Success is only reported after the
 * server has verified the payment signature (POST /payments/verify).
 */
export async function payForOrder({ payload, user, onVerified, onDismiss, onError }) {
  await loadScript();
  const rzp = new window.Razorpay({
    key: payload.keyId,
    amount: payload.amount,
    currency: payload.currency,
    order_id: payload.razorpayOrderId,
    name: 'Lapzo India',
    description: `Order LZ-${String(payload.orderId).padStart(5, '0')}`,
    prefill: { name: user?.name, email: user?.email, contact: user?.phone },
    theme: { color: '#f28c1b' },
    modal: { ondismiss: onDismiss },
    handler: async (resp) => {
      try {
        const { order } = await api.post('/payments/verify', {
          razorpay_order_id: resp.razorpay_order_id,
          razorpay_payment_id: resp.razorpay_payment_id,
          razorpay_signature: resp.razorpay_signature,
        });
        onVerified(order);
      } catch (e) {
        onError(`${e.message}. If money was deducted, it will be confirmed automatically within a few minutes; check My Orders.`);
      }
    },
  });
  rzp.on('payment.failed', (r) => onError(r?.error?.description || 'Payment failed. You can try again.'));
  rzp.open();
}
