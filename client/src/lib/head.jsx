import { createContext, useContext, useEffect } from 'react';
import { useSite } from './site.jsx';
import { abs, breadcrumbJsonLd, truncate } from './seo.js';

// Tiny head manager (no extra dependency).  On the server every <Seo> pushes its tags into a collector that is
// written into the HTML <head>; in the browser the same tags are applied to document.head after each navigation.
const HeadCtx = createContext(null);
export const HeadProvider = ({ collector = null, children }) => <HeadCtx.Provider value={collector}>{children}</HeadCtx.Provider>;

const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

export function serializeHead(tags) {
  return tags.map((t) => {
    if (t.tag === 'title') return `<title data-seo>${text(t.text)}</title>`;
    if (t.tag === 'script') return `<script type="application/ld+json" data-seo>${json(t.json)}</script>`;
    return `<${t.tag}${Object.entries(t.attrs).map(([k, v]) => ` ${k}="${attr(v)}"`).join('')} data-seo>`;
  }).join('\n');
}

function applyHead(tags) {
  document.head.querySelectorAll('[data-seo]').forEach((n) => n.remove());
  for (const t of tags) {
    if (t.tag === 'title') { document.title = t.text; continue; }
    const el = document.createElement(t.tag);
    if (t.tag === 'script') { el.type = 'application/ld+json'; el.textContent = JSON.stringify(t.json); } else Object.entries(t.attrs).forEach(([k, v]) => el.setAttribute(k, v));
    el.setAttribute('data-seo', '');
    document.head.appendChild(el);
  }
}

export function buildTags({ title, description, path, image, imageAlt, type = 'website', noindex = false, jsonLd = [], crumbs, price }, site) {
  const desc = truncate(description, 160);
  const url = path ? abs(site, path) : null;
  const img = image ? abs(site, image) : abs(site, '/og-default.png');
  const isDefaultImg = !image;
  const alt = imageAlt || title;
  const robots = !site.indexable ? 'noindex,nofollow' : noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large';
  const meta = (k, name, content) => ({ tag: 'meta', attrs: { [k]: name, content } });
  const tags = [
    { tag: 'title', text: title },
    meta('name', 'description', desc),
    meta('name', 'robots', robots),
    ...(url ? [{ tag: 'link', attrs: { rel: 'canonical', href: url } }] : []),
    meta('property', 'og:site_name', site.name), meta('property', 'og:locale', 'en_IN'),
    meta('property', 'og:type', type.replace(/^og:/, '')), meta('property', 'og:title', title), meta('property', 'og:description', desc),
    ...(url ? [meta('property', 'og:url', url)] : []),
    meta('property', 'og:image', img), meta('property', 'og:image:alt', alt),
    ...(isDefaultImg ? [meta('property', 'og:image:width', '1200'), meta('property', 'og:image:height', '630')] : []),
    meta('name', 'twitter:card', 'summary_large_image'), meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', desc), meta('name', 'twitter:image', img), meta('name', 'twitter:image:alt', alt),
    ...(price ? [meta('property', 'product:price:amount', Number(price.amount).toFixed(2)), meta('property', 'product:price:currency', 'INR'),
      meta('property', 'product:availability', price.inStock ? 'in stock' : 'out of stock')] : []),
  ];
  const blocks = [...(Array.isArray(jsonLd) ? jsonLd : [jsonLd]), ...(crumbs ? [breadcrumbJsonLd(site, crumbs)] : [])].filter(Boolean);
  blocks.forEach((b) => tags.push({ tag: 'script', json: b }));
  return tags;
}

/** One per page: title, description, canonical, robots, Open Graph, Twitter card and JSON-LD. */
export function Seo(props) {
  const site = useSite();
  const collector = useContext(HeadCtx);
  const tags = buildTags(props, site);
  if (collector) collector.splice(0, collector.length, ...tags); // server render
  const key = JSON.stringify(tags);
  useEffect(() => { applyHead(tags); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
