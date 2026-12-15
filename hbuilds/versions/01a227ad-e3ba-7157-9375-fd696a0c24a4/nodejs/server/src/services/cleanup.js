import { pool, withTx } from '../config/db.js';
import { releaseStock } from './orders.js';

const EXPIRY_MINUTES = 30;

// Cancel unpaid orders older than 30 min and release reserved stock.
export async function expireStaleOrders() {
  const { rows } = await pool.query(
    `SELECT id FROM orders WHERE status='pending_payment' AND payment_status IN ('pending','failed')
     AND created_at < now() - ($1 || ' minutes')::interval`,
    [EXPIRY_MINUTES]
  );
  for (const { id } of rows) {
    await withTx(async (c) => {
      const r = await c.query(
        `UPDATE orders SET status='cancelled', updated_at=now()
         WHERE id=$1 AND status='pending_payment' AND payment_status IN ('pending','failed') RETURNING id`,
        [id]
      );
      if (r.rowCount) await releaseStock(c, id);
    });
  }
  if (rows.length) console.log(`Expired ${rows.length} unpaid order(s)`);
}

export function startCleanupJob() {
  const run = () => expireStaleOrders().catch((e) => console.error('Cleanup failed:', e.message));
  setTimeout(run, 10_000);
  return setInterval(run, 5 * 60 * 1000);
}
