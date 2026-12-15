import fs from 'fs';
import path from 'path';
import express from 'express';
import { fileURLToPath, pathToFileURL } from 'url';
import { site, publicSite } from '../config/site.js';
import { env } from '../config/env.js';
import { matchRoute } from './routes.js';
import { loaders } from './loaders.js';

const clientRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client');
// JSON that is safe to put inside an HTML <script type="application/json"> block
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const NOINDEX = '<meta name="robots" content="noindex,nofollow">\n';

/**
 * Serves the built website: static files + HTML pages.
 *  - public pages are server-rendered (full HTML for search engines and fast first paint)
 *  - private pages (cart, login, account, admin) get a client-rendered shell marked noindex
 * Returns null if the client has not been built yet.
 */
export async function createClientServer() {
  const distDir = path.join(clientRoot, 'dist');
  const templateFile = path.join(distDir, 'index.html');
  if (!fs.existsSync(templateFile)) return null;
  const template = fs.readFileSync(templateFile, 'utf8');
  for (const marker of ['<!--app-head-->', '<!--app-html-->', '<!--app-data-->']) {
    if (!template.includes(marker)) throw new Error(`client/dist/index.html is missing ${marker}: rebuild the client (npm run build)`);
  }

  let ssr = null;
  const ssrFile = path.join(clientRoot, 'dist-ssr', 'entry-server.js');
  if (site.ssrEnabled && fs.existsSync(ssrFile)) {
    try { ssr = await import(pathToFileURL(ssrFile).href); } catch (e) { console.error('SSR bundle failed to load; serving client-rendered pages:', e.message); }
  }

  const staticMiddleware = express.static(distDir, {
    index: false,
    setHeaders(res, file) {
      res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');
    },
  });

  const headBase = (site.indexable ? '' : NOINDEX) +
    (env.GSC_VERIFICATION ? `<meta name="google-site-verification" content="${env.GSC_VERIFICATION}">\n` : '');

  function send(res, status, { html = '', headHtml = '', data = null, noindex = false }) {
    const out = template
      .replace('<!--app-head-->', () => headBase + headHtml)
      .replace('<!--app-html-->', () => html)
      .replace('<!--app-data-->', () => `<script type="application/json" id="__SITE__">${safeJson(publicSite())}</script>${data ? `<script type="application/json" id="__DATA__">${safeJson(data)}</script>` : ''}`);
    res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    if (noindex) res.set('X-Robots-Tag', 'noindex, nofollow');
    res.send(out);
  }

  async function handler(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const url = new URL(req.originalUrl, 'http://placeholder');
    if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return res.status(404).type('text/plain').send('Not found'); // missing file, not a page
    const m = matchRoute(url.pathname);

    if (m.kind === 'private' || !ssr) { // client-rendered shell
      const hide = m.kind !== 'ssr';
      return send(res, m.kind === 'unknown' ? 404 : 200, { headHtml: hide ? NOINDEX : '', noindex: hide });
    }
    try {
      const loaded = m.kind === 'ssr' ? await loaders[m.name](url, m.params) : { data: await loaders.common() };
      const missing = m.kind === 'unknown' || loaded.notFound;
      const { html, headHtml } = ssr.render(missing ? '/not-found' : req.originalUrl, { data: loaded.data, site: publicSite() });
      return send(res, missing ? 404 : 200, { html, headHtml, data: loaded.data, noindex: missing });
    } catch (e) {
      console.error('SSR failed, falling back to client rendering:', e);
      return send(res, 200, { headHtml: '' });
    }
  }

  return { staticMiddleware, handler, ssrActive: !!ssr };
}
