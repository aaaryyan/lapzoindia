import { Router } from 'express';
import { site } from '../config/site.js';
import { asyncHandler } from '../lib/utils.js';
import { listSitemapEntries } from '../services/catalogData.js';

const router = Router();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (p) => (/^https?:\/\//.test(p) ? p : `${site.url}${p}`);

router.get('/robots.txt', (_req, res) => {
  res.type('text/plain');
  if (!site.indexable) return res.send('User-agent: *\nDisallow: /\n'); // staging / local copy
  res.send([
    'User-agent: *', 'Allow: /',
    'Disallow: /admin', 'Disallow: /api/', 'Disallow: /cart', 'Disallow: /checkout',
    'Disallow: /login', 'Disallow: /register', 'Disallow: /account', '',
    `Sitemap: ${site.url}/sitemap.xml`, '',
  ].join('\n'));
});

let cache = { at: 0, xml: '' };
router.get('/sitemap.xml', asyncHandler(async (_req, res) => {
  if (!site.indexable) return res.status(404).type('text/plain').send('Not available on a non-public site.');
  if (Date.now() - cache.at > 10 * 60 * 1000) {
    const { products, categories } = await listSitemapEntries();
    const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);
    const url = (loc, { lastmod, priority, changefreq, images = [] } = {}) =>
      `  <url>\n    <loc>${esc(abs(loc))}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}${changefreq ? `\n    <changefreq>${changefreq}</changefreq>` : ''}${priority ? `\n    <priority>${priority}</priority>` : ''}${images.map((i) => `\n    <image:image><image:loc>${esc(abs(i))}</image:loc></image:image>`).join('')}\n  </url>`;
    const newest = day(products.reduce((m, p) => (!m || p.updated_at > m ? p.updated_at : m), null));
    const entries = [
      url('/', { priority: '1.0', changefreq: 'daily', lastmod: newest }),
      url('/catalogue', { priority: '0.9', changefreq: 'daily', lastmod: newest }),
      ...categories.map((c) => url(`/category/${c.slug}`, { priority: '0.8', changefreq: 'daily', lastmod: day(c.updated) })),
      ...products.map((p) => url(`/product/${p.slug}`, { priority: '0.7', changefreq: 'weekly', lastmod: day(p.updated_at), images: p.images.filter((i) => i.startsWith('/uploads/')) })),
      url('/about', { priority: '0.4', changefreq: 'yearly' }),
      url('/contact', { priority: '0.4', changefreq: 'yearly' }),
      url('/privacy-policy', { priority: '0.2', changefreq: 'yearly' }),
    ];
    cache = { at: Date.now(), xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join('\n')}\n</urlset>\n` };
  }
  res.type('application/xml').send(cache.xml);
}));
export const clearSitemapCache = () => { cache = { at: 0, xml: '' }; };

export default router;
