import { z } from 'zod';
import { query } from '../config/db.js';
import { VISIBLE_VARIANT } from './variants.js';

const VARIANT_COUNT = `(SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.id AND ${VISIBLE_VARIANT}) AS variant_count`;

// Shared by the JSON API and by server-side rendering (so both always show the same data).
export const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

export const productCard = (p) => ({
  id: p.id, slug: p.slug, title: p.title, brand: p.brand, model: p.model,
  price: p.price, stock: p.stock, inStock: p.stock > 0,
  category: p.category_name ? { name: p.category_name, slug: p.category_slug } : null,
  image: p.image, variantCount: Number(p.variant_count || 0), // >0: price is the cheapest option ("from")
});

export async function listCategories() {
  const { rows } = await query(
    `SELECT c.id, c.name, c.slug, COUNT(p.id) FILTER (WHERE p.is_active) AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id
     HAVING COUNT(p.id) FILTER (WHERE p.is_active) > 0 ORDER BY c.name`);
  return { categories: rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, productCount: r.product_count })) };
}

// Any category that exists (even with no visible products yet)
export async function getCategory(slug) {
  const { rows } = await query(
    `SELECT c.id, c.name, c.slug, COUNT(p.id) FILTER (WHERE p.is_active) AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id=c.id WHERE c.slug=$1 GROUP BY c.id`, [slug]);
  const r = rows[0];
  return r ? { id: r.id, name: r.name, slug: r.slug, productCount: r.product_count } : null;
}

export async function listBrands() {
  const { rows } = await query(`SELECT brand FROM products WHERE is_active AND brand IS NOT NULL AND brand <> '' GROUP BY brand ORDER BY brand`);
  return { brands: rows.map((r) => r.brand) };
}

export async function listProducts(raw) {
  const { q, category, brand, minPrice, maxPrice, inStock, sort, page, limit } = listSchema.parse(raw);
  const where = ['p.is_active = TRUE'];
  const params = [];
  const add = (v) => { params.push(v); return `$${params.length}`; };
  if (q) { const t = add(`%${q}%`); where.push(`(p.title ILIKE ${t} OR p.brand ILIKE ${t} OR p.model ILIKE ${t})`); }
  if (category) where.push(`c.slug = ${add(category)}`);
  if (brand) where.push(`lower(p.brand) = lower(${add(brand)})`);
  if (minPrice !== undefined || maxPrice !== undefined) where.push('p.price > 0'); // unpriced items have no price to filter on
  if (minPrice !== undefined) where.push(`p.price >= ${add(minPrice)}`);
  if (maxPrice !== undefined) where.push(`p.price <= ${add(maxPrice)}`);
  if (inStock === 'true') where.push('p.stock > 0');
  const order = { newest: 'p.created_at DESC, p.id DESC', price_asc: '(p.price = 0) ASC, p.price ASC, p.id', price_desc: 'p.price DESC, p.id' }[sort];
  const base = `FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE ${where.join(' AND ')}`;
  const total = (await query(`SELECT COUNT(*) AS n ${base}`, params)).rows[0].n;
  const { rows } = await query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
       (SELECT url FROM product_images i WHERE i.product_id=p.id ORDER BY position, id LIMIT 1) AS image, ${VARIANT_COUNT}
     ${base} ORDER BY ${order} LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`, params);
  return { products: rows.map(productCard), total, page, pages: Math.ceil(total / limit) };
}

export async function getProductBySlug(slug) {
  const { rows } = await query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
       COALESCE((SELECT json_agg(url ORDER BY position, id) FROM product_images i WHERE i.product_id=p.id), '[]') AS images, ${VARIANT_COUNT}
     FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.slug=$1 AND p.is_active`, [slug]);
  const p = rows[0];
  if (!p) return null;
  const rel = await query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
       (SELECT url FROM product_images i WHERE i.product_id=p.id ORDER BY position, id LIMIT 1) AS image, ${VARIANT_COUNT}
     FROM products p LEFT JOIN categories c ON c.id=p.category_id
     WHERE p.is_active AND p.id <> $1 AND ($2::int IS NULL OR p.category_id = $2)
     ORDER BY (p.brand IS NOT DISTINCT FROM $3) DESC, p.created_at DESC LIMIT 4`, [p.id, p.category_id, p.brand]);
  const vr = await query(
    `SELECT v.id, v.label, v.price, v.stock, v.specs FROM product_variants v
     WHERE v.product_id = $1 AND ${VISIBLE_VARIANT} ORDER BY v.position, v.id`, [p.id]);
  return {
    product: {
      ...productCard({ ...p, image: p.images[0] }),
      variants: vr.rows.map((v) => ({ id: v.id, label: v.label, price: v.price, stock: v.stock, inStock: v.stock > 0, specs: v.specs })), description: p.description, specs: p.specs, images: p.images,
      updatedAt: p.updated_at, related: rel.rows.map(productCard),
    },
  };
}

// For sitemap.xml: every visible product with its images
export async function listSitemapEntries() {
  const products = await query(
    `SELECT p.slug, p.updated_at, COALESCE((SELECT json_agg(url ORDER BY position, id) FROM product_images i WHERE i.product_id=p.id), '[]') AS images
     FROM products p WHERE p.is_active ORDER BY p.id`);
  const cats = await query(
    `SELECT c.slug, MAX(p.updated_at) AS updated FROM categories c JOIN products p ON p.category_id=c.id AND p.is_active GROUP BY c.id ORDER BY c.slug`);
  return { products: products.rows, categories: cats.rows };
}
