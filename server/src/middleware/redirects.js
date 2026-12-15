import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { site } from '../config/site.js';

// 301 redirects: one hop only, never a chain or a loop.
//   * tidy-ups   : trailing slash, double slashes, UPPER-case paths
//   * legacy URLs: edit src/config/redirects.json  ("/old-path": "/new-path")
//   * /catalogue?category=laptops  ->  /category/laptops   (clean, indexable category URL)
//   * www <-> non-www host        ->  the host in SITE_URL
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../config/redirects.json');

export function loadLegacyMap(raw = JSON.parse(fs.readFileSync(file, 'utf8'))) {
  const map = {};
  for (const [from, to0] of Object.entries(raw)) {
    let to = to0; let hops = 0;
    while (raw[to] && hops++ < 10) to = raw[to]; // collapse chains: A->B->C becomes A->C
    if (to === from || hops >= 10) { console.warn(`Redirect ignored (loop): ${from}`); continue; }
    map[from] = to;
  }
  return map;
}
const legacy = loadLegacyMap();

const SKIP = /^\/(api|uploads|assets)(\/|$)|\.(xml|txt|svg|png|jpe?g|webp|ico|js|css|map|json|woff2?)$/i;

export function resolveRedirect({ host, pathname, search }) {
  if (SKIP.test(pathname)) return null;
  let p = pathname.replace(/\/{2,}/g, '/').toLowerCase();
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if (legacy[p]) p = legacy[p];
  const params = new URLSearchParams(search);
  let changed = p !== pathname;
  const cat = params.get('category');
  if (p === '/catalogue' && cat && /^[a-z0-9-]+$/i.test(cat)) { p = `/category/${cat.toLowerCase()}`; params.delete('category'); changed = true; }
  const h = String(host || '').replace(/:\d+$/, '').toLowerCase();
  const wrongHost = site.indexable && h && h !== site.host && (h === `www.${site.host}` || `www.${h}` === site.host);
  if (!changed && !wrongHost) return null;
  const qs = params.toString();
  return `${wrongHost ? site.url : ''}${p}${qs ? `?${qs}` : ''}`;
}

export function redirectMiddleware(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const u = new URL(req.originalUrl, 'http://placeholder');
  const to = resolveRedirect({ host: req.hostname, pathname: u.pathname, search: u.search });
  return to ? res.redirect(301, to) : next();
}

// Pages that must never be indexed (login, cart, account, admin, API)
export const PRIVATE_PATH = /^\/(admin|api|cart|checkout|login|register|account)(\/|$)/;
export const noindexMiddleware = (req, res, next) => {
  if (PRIVATE_PATH.test(req.path)) res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
};
