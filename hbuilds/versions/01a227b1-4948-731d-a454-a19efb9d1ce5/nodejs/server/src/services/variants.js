// An option is shown in the shop when it is switched on. (Without a price it shows "Price on request" and cannot be bought.)
export const VISIBLE_VARIANT = 'v.is_active';

/**
 * Keeps products.price (= cheapest PRICED visible variant, 0 if none) and products.stock (= total of visible variants) in step with
 * the variants, so catalogue cards, sorting, price filters and the sitemap keep working unchanged.
 * Does nothing for products without visible variants.
 */
export async function syncProductFromVariants(client, productId) {
  const { rows: [r] } = await client.query(
    `SELECT COUNT(*) AS n, MIN(price) FILTER (WHERE price > 0) AS min_price, COALESCE(SUM(stock), 0) AS total
     FROM product_variants v WHERE v.product_id = $1 AND ${VISIBLE_VARIANT}`, [productId]);
  if (Number(r.n) === 0) return;
  await client.query('UPDATE products SET price = $2, stock = $3, updated_at = now() WHERE id = $1', [productId, r.min_price ?? 0, r.total]);
}
