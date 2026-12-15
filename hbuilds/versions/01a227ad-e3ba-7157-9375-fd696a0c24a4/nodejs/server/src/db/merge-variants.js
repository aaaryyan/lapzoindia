import { pool } from '../config/db.js';
import { planMerges } from './variants.js';

/**
 * Folds duplicate listings of the same model into one product family. NOTHING IS DELETED:
 *  - the kept row receives any missing price, the summed stock, extra specs and the photos of the folded row;
 *  - the folded row is hidden (merged_into -> kept row) so old links and past orders keep working.
 * Run order after loading data:  seed:catalogue  ->  import:pricing  ->  node src/db/merge-variants.js
 * Safe to re-run. Use --dry-run to see the plan without changing anything.
 */
const dry = process.argv.includes('--dry-run');

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT id, slug, title, description, specs, price, stock, family_slug, opt_cpu, opt_ram, opt_storage
       FROM products WHERE merged_into IS NULL AND family_slug IS NOT NULL ORDER BY family_slug, id`);
    const byId = new Map(rows.map((r) => [r.id, r]));
    const before = (await client.query(
      `SELECT COUNT(DISTINCT COALESCE(family_slug, slug)) AS n FROM products WHERE is_active AND merged_into IS NULL`)).rows[0].n;

    const { merges, separate } = planMerges(rows);

    for (const s of separate) {
      const r = byId.get(s.id); const k = byId.get(s.keeperId);
      console.log(`SEPARATE  same model & options but different prices, kept as its own listing: "${r.title}" (${r.price}) vs "${k.title}" (${k.price})`);
      await client.query('UPDATE products SET family_slug=$2 WHERE id=$1', [s.id, `${r.family_slug}#${r.slug}`]);
    }

    for (const m of merges) {
      const keeper = byId.get(m.keeperId); const loser = byId.get(m.loserId);
      console.log(`${m.kind === 'duplicate' ? 'MERGE     ' : 'SUPERSEDE '} "${loser.title}"  ->  "${keeper.title}"`);
      const price = Number(keeper.price) > 0 ? keeper.price : loser.price;
      const stock = keeper.stock + loser.stock;
      const description = (keeper.description || '').trim() ? keeper.description : loser.description;
      await client.query(
        'UPDATE products SET price=$2, stock=$3, description=$4, updated_at=now() WHERE id=$1',
        [keeper.id, price, stock, description]);
      keeper.price = price; keeper.stock = stock; keeper.description = description;
      // specs: fill in anything the target rows are missing (their own values always win)
      for (const id of m.fillIds) {
        const t = byId.get(id);
        const specs = { ...loser.specs, ...t.specs };
        if (JSON.stringify(specs) !== JSON.stringify(t.specs)) {
          await client.query('UPDATE products SET specs=$2, updated_at=now() WHERE id=$1', [t.id, JSON.stringify(specs)]);
          t.specs = specs;
        }
      }
      await client.query('UPDATE product_images SET product_id=$1 WHERE product_id=$2', [keeper.id, loser.id]);
      await client.query('UPDATE products SET merged_into=$1, is_active=FALSE, stock=0, updated_at=now() WHERE id=$2', [keeper.id, loser.id]);
    }

    const after = (await client.query(
      `SELECT COUNT(DISTINCT COALESCE(family_slug, slug)) AS n FROM products WHERE is_active AND merged_into IS NULL`)).rows[0].n;
    console.log(`\nCatalogue listings: ${before} -> ${after}. Folded ${merges.length} duplicate row(s); ${separate.length} price conflict(s) left as separate listings.`);
    await client.query(dry ? 'ROLLBACK' : 'COMMIT');
    if (dry) console.log('DRY RUN: nothing was changed.');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('Merge failed, nothing was changed:', e.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
run();
