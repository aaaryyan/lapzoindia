import fs from 'fs';
import { pool } from '../config/db.js';

/**
 *  npm run export:pricing            -> writes pricing.csv (slug,title,price,stock) with current values
 *  npm run import:pricing [file.csv] -> applies price + stock from the CSV (columns: slug, price, stock)
 *  A product becomes visible in the shop automatically once it has price > 0.
 */
const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

function parseCsv(text) {
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

async function exportCsv() {
  const { rows } = await pool.query('SELECT slug,title,price,stock FROM products ORDER BY id');
  const out = ['slug,title,price,stock', ...rows.map((r) => [r.slug, csvEscape(r.title), r.price || '', r.stock].join(','))].join('\n');
  fs.writeFileSync('pricing.csv', out + '\n');
  console.log(`Wrote pricing.csv with ${rows.length} products. Fill in price (INR, GST inclusive) and stock, then run: npm run import:pricing`);
}

async function importCsv(file) {
  if (!fs.existsSync(file)) throw new Error(`File not found: ${file}`);
  const [header, ...data] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const col = (n) => header.map((h) => h.trim().toLowerCase()).indexOf(n);
  const [iS, iP, iK] = [col('slug'), col('price'), col('stock')];
  if (iS < 0 || iP < 0 || iK < 0) throw new Error('CSV needs the columns: slug, price, stock');
  let ok = 0; const problems = [];
  const jobs = [];
  for (const [n, r] of data.entries()) {
    const slug = (r[iS] || '').trim(); const priceRaw = (r[iP] || '').trim(); const stockRaw = (r[iK] || '').trim();
    if (!slug || (!priceRaw && !stockRaw)) continue; // blank row: skip
    const price = priceRaw === '' ? null : Number(priceRaw.replace(/[₹,\s]/g, ''));
    const stock = stockRaw === '' ? null : Number(stockRaw);
    if ((price !== null && (!Number.isFinite(price) || price < 0)) || (stock !== null && (!Number.isInteger(stock) || stock < 0))) {
      problems.push(`Row ${n + 2} (${slug}): invalid price/stock`); continue;
    }
    jobs.push({ n, slug, price, stock });
  }
  const BATCH = 10; // runs 10 at a time, much faster on a remote database
  for (let i = 0; i < jobs.length; i += BATCH) {
    const results = await Promise.all(jobs.slice(i, i + BATCH).map((j) => pool.query(
      `UPDATE products SET price=COALESCE($2,price), stock=COALESCE($3,stock),
         is_active = CASE WHEN merged_into IS NOT NULL THEN FALSE WHEN COALESCE($2,price) > 0 THEN TRUE ELSE is_active END, updated_at=now()
       WHERE slug=$1`, [j.slug, j.price, j.stock])));
    results.forEach((res, k) => { const j = jobs[i + k]; if (res.rowCount) ok++; else problems.push(`Row ${j.n + 2}: no product with slug "${j.slug}"`); });
    const done = Math.min(i + BATCH, jobs.length);
    if (done % 100 === 0 || done === jobs.length) console.log(`  ${done} / ${jobs.length}`);
  }
  console.log(`Updated ${ok} product(s).`);
  problems.forEach((p) => console.log('  !', p));
  if (problems.length) process.exitCode = 1;
}

const [mode, file] = process.argv.slice(2);
(mode === 'export' ? exportCsv() : importCsv(file || 'pricing.csv'))
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());
