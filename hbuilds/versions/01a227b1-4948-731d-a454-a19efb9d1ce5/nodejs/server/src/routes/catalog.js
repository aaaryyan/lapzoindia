import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../lib/utils.js';

const router = Router();

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

// One catalogue card = one model family. For a family with several options (processor / RAM / storage)
// the card shows the family name, the lowest price and whether ANY option is in stock.
export const productCard = (p) => {
  const multi = Number(p.variant_count) > 1;
  return {
    id: p.id, slug: p.slug,
    title: multi && p.family_title ? p.family_title : p.title,
    brand: p.brand, model: p.model,
    price: p.price, stock: p.stock, inStock: p.stock > 0,
    variantCount: multi ? Number(p.variant_count) : 1,
    fromPrice: p.from_price != null ? Number(p.from_price) : null,
    toPrice: p.to_price != null ? Number(p.to_price) : null,
    anyInStock: p.any_in_stock != null ? Boolean(p.any_in_stock) : p.stock > 0,
    category: p.category_name ? { name: p.category_name, slug: p.category_slug } : null,
    image: p.image,
  };
};

const FAMILY = 'COALESCE(p.family_slug, p.slug)';

router.get('/config', (_req, res) => res.json({ shippingInr: env.SHIPPING_FLAT_INR }));

router.get('/categories', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.slug,
       COUNT(DISTINCT ${FAMILY}) FILTER (WHERE p.is_active AND p.merged_into IS NULL) AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id=c.id
     GROUP BY c.id
     HAVING COUNT(p.id) FILTER (WHERE p.is_active AND p.merged_into IS NULL) > 0 ORDER BY c.name`);
  res.json({ categories: rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, productCount: r.product_count })) });
}));

router.get('/brands', asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT brand FROM products WHERE is_active AND merged_into IS NULL AND brand IS NOT NULL AND brand <> '' GROUP BY brand ORDER BY brand`);
  res.json({ brands: rows.map((r) => r.brand) });
}));

router.get('/products', validate(listSchema, 'query'), asyncHandler(async (req, res) => {
  const { q, category, brand, minPrice, maxPrice, inStock, sort, page, limit } = req.validatedQuery;
  const where = ['p.is_active = TRUE', 'p.merged_into IS NULL'];
  const params = [];
  const add = (v) => { params.push(v); return `$${params.length}`; };
  if (q) { const t = add(`%${q}%`); where.push(`(p.title ILIKE ${t} OR p.brand ILIKE ${t} OR p.model ILIKE ${t})`); }
  if (category) where.push(`c.slug = ${add(category)}`);
  if (brand) where.push(`lower(p.brand) = lower(${add(brand)})`);
  if (minPrice !== undefined) where.push(`p.price >= ${add(minPrice)}`);
  if (maxPrice !== undefined) where.push(`p.price <= ${add(maxPrice)}`);
  if (inStock === 'true') where.push('p.stock > 0');
  const shown = 'COALESCE(from_price, price)';
  const order = {
    newest: 'created_at DESC, id',
    price_asc: `(${shown} = 0) ASC, ${shown} ASC, id`,
    price_desc: `${shown} DESC, id`,
  }[sort];
  const base = `FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE ${where.join(' AND ')}`;

  const total = (await query(`SELECT COUNT(DISTINCT ${FAMILY}) AS n ${base}`, params)).rows[0].n;
  const { rows } = await query(
    `WITH reps AS (
       SELECT DISTINCT ON (${FAMILY})
         p.*, c.name AS category_name, c.slug AS category_slug,
         (SELECT url FROM product_images i WHERE i.product_id=p.id ORDER BY position, id LIMIT 1) AS image,
         COUNT(*) OVER w AS variant_count,
         MIN(p.price) FILTER (WHERE p.price > 0) OVER w AS from_price,
         MAX(p.price) FILTER (WHERE p.price > 0) OVER w AS to_price,
         BOOL_OR(p.stock > 0) OVER w AS any_in_stock
       ${base}
       WINDOW w AS (PARTITION BY ${FAMILY})
       ORDER BY ${FAMILY}, (p.price > 0) DESC, (p.stock > 0) DESC, p.price ASC, p.id ASC
     )
     SELECT * FROM reps ORDER BY ${order} LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`, params);
  res.json({ products: rows.map(productCard), total, page, pages: Math.ceil(total / limit) });
}));

const PRODUCT_SQL = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug,
    COALESCE((SELECT json_agg(url ORDER BY position, id) FROM product_images i WHERE i.product_id=p.id), '[]') AS images
  FROM products p LEFT JOIN categories c ON c.id=p.category_id`;

const full = (p) => ({
  ...productCard({ ...p, image: p.images[0] }),
  description: p.description, specs: p.specs, images: p.images,
  options: { cpu: p.opt_cpu, ram: p.opt_ram, storage: p.opt_storage },
});

router.get('/products/:slug', asyncHandler(async (req, res) => {
  let p = (await query(`${PRODUCT_SQL} WHERE p.slug=$1`, [req.params.slug])).rows[0];
  // an old link to a listing that was folded into another one opens the listing it was merged into
  if (p && p.merged_into) p = (await query(`${PRODUCT_SQL} WHERE p.id=$1`, [p.merged_into])).rows[0];
  if (!p || !p.is_active) throw new AppError(404, 'Product not found');

  let family = null;
  if (p.family_slug) {
    const { rows } = await query(
      `${PRODUCT_SQL} WHERE p.family_slug=$1 AND p.is_active AND p.merged_into IS NULL ORDER BY p.id`, [p.family_slug]);
    if (rows.length > 1) family = { title: p.family_title, variants: rows.map(full) };
  }
  res.json({ product: full(p), family });
}));

export default router;
