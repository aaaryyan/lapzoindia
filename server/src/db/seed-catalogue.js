import { pool } from '../config/db.js';
import { slugify } from '../lib/utils.js';
import { products } from './catalogue.data.js';
import { variantMeta } from './variants.js';

/**
 * Idempotent. Creates/updates the Phase-2 catalogue.
 *  - NEW products are created VISIBLE with price 0 and stock 0 (nothing is invented).
 *    A product with no price shows as "Price on request" and cannot be ordered until a price is set.
 *  - Re-running refreshes title/brand/model/description/specs/category and the model-family options, and makes every
 *    catalogue product visible (except rows already folded into another listing by merge-variants.js).
 *    It never overwrites price or stock you have already set.
 *  - Removes the Phase-1 placeholder products.
 */
async function run() {
  const del = await pool.query("DELETE FROM products WHERE model LIKE 'DEMO-%' OR title LIKE '%(Placeholder)%'");
  if (del.rowCount) console.log(`Removed ${del.rowCount} placeholder product(s)`);

  for (const name of [...new Set(products.map((p) => p.category))]) {
    await pool.query('INSERT INTO categories (name,slug) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING', [name, slugify(name)]);
  }

  const catIds = new Map();
  for (const name of new Set(products.map((p) => p.category))) {
    const { rows: [c] } = await pool.query('SELECT id FROM categories WHERE slug=$1', [slugify(name)]);
    catIds.set(name, c.id);
  }

  let created = 0; let updated = 0; let done = 0;
  const upsert = async (p) => {
    const v = variantMeta(p);
    const r = await pool.query(
      `INSERT INTO products (category_id,title,slug,brand,model,description,specs,price,stock,is_active,
                             family_slug,family_title,opt_cpu,opt_ram,opt_storage)
       VALUES ($1,$2,$3,$4,$5,$6,$7,0,0,TRUE,$8,$9,$10,$11,$12)
       ON CONFLICT (slug) DO UPDATE SET category_id=EXCLUDED.category_id, title=EXCLUDED.title, brand=EXCLUDED.brand,
         model=EXCLUDED.model, description=EXCLUDED.description, specs=EXCLUDED.specs,
         family_slug=EXCLUDED.family_slug, family_title=EXCLUDED.family_title,
         opt_cpu=EXCLUDED.opt_cpu, opt_ram=EXCLUDED.opt_ram, opt_storage=EXCLUDED.opt_storage,
         is_active = (products.merged_into IS NULL), updated_at=now()
       RETURNING (xmax = 0) AS inserted`,
      [catIds.get(p.category), p.title, slugify(p.title), p.brand, p.model, p.description, JSON.stringify(p.specs),
        v.familySlug, v.familyTitle, v.cpu, v.ram, v.storage]);
    r.rows[0].inserted ? created++ : updated++;
  };
  const BATCH = 10; // runs 10 at a time, much faster on a remote database
  for (let i = 0; i < products.length; i += BATCH) {
    await Promise.all(products.slice(i, i + BATCH).map(upsert));
    done = Math.min(i + BATCH, products.length);
    if (done % 100 === 0 || done === products.length) console.log(`  ${done} / ${products.length}`);
  }
  console.log(`Catalogue: ${created} created, ${updated} updated (${products.length} total).`);
  console.log('All products are visible. Products without a price show "Price on request". Next run: npm run import:pricing, then: node src/db/merge-variants.js');
}

run().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
