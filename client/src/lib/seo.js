// Helpers that build absolute URLs and schema.org JSON-LD. Only verified facts are used: no invented
// ratings, reviews, phone numbers or addresses. Optional business details appear only if configured.
export const abs = (site, p) => (/^https?:\/\//.test(p) ? p : `${site.url}${p.startsWith('/') ? '' : '/'}${p}`);

export function truncate(text, max = 155) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 60))}…`;
}

export const organizationJsonLd = (site) => ({
  '@context': 'https://schema.org', '@type': 'Organization', '@id': `${site.url}/#organization`,
  name: site.name, legalName: site.legalName, url: site.url, logo: abs(site, '/logo.png'),
  address: {
    '@type': 'PostalAddress', streetAddress: site.streetAddress || 'Nehru Place', addressLocality: 'New Delhi', addressRegion: 'Delhi', addressCountry: 'IN',
    ...(site.postalCode ? { postalCode: site.postalCode } : {}),
  },
  ...(site.email ? { email: site.email } : {}), ...(site.phone ? { telephone: site.phone } : {}),
  ...(site.social?.length ? { sameAs: site.social } : {}),
});

export const websiteJsonLd = (site) => ({
  '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${site.url}/#website`, url: site.url, name: site.name,
  publisher: { '@id': `${site.url}/#organization` }, inLanguage: 'en-IN',
  potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${site.url}/catalogue?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
});

export const breadcrumbJsonLd = (site, crumbs) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(site, c.path) })),
});

export function productJsonLd(site, p) {
  const url = abs(site, `/product/${p.slug}`);
  const photos = (p.images || []).filter((i) => i.startsWith('/uploads/')).map((i) => abs(site, i));
  const refurb = p.category?.slug === 'laptops' ? { itemCondition: 'https://schema.org/RefurbishedCondition' } : {}; // all laptops are refurbished
  const stockUrl = (inStock) => (inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock');
  const seller = { '@id': `${site.url}/#organization` };
  const money = (n) => Number(n).toFixed(2);
  const vs = (p.variants || []).filter((v) => Number(v.price) > 0); // only priced options can be offered
  let offers = null; // no price = no offer (an Offer without a price would be invalid)
  if (vs.length === 1) {
    offers = { '@type': 'Offer', url, priceCurrency: 'INR', price: money(vs[0].price), availability: stockUrl(vs[0].inStock), ...refurb, seller };
  } else if (vs.length > 1) { // different specifications at different prices
    const prices = vs.map((v) => v.price);
    offers = {
      '@type': 'AggregateOffer', url, priceCurrency: 'INR', lowPrice: money(Math.min(...prices)), highPrice: money(Math.max(...prices)), offerCount: vs.length,
      availability: stockUrl(vs.some((v) => v.inStock)),
      offers: vs.map((v) => ({ '@type': 'Offer', name: v.label, sku: `${p.id}-${v.id}`, url: `${url}?variant=${v.id}`, priceCurrency: 'INR', price: money(v.price), availability: stockUrl(v.inStock), ...refurb, seller })),
    };
  } else if (Number(p.price) > 0) {
    offers = { '@type': 'Offer', url, priceCurrency: 'INR', price: money(p.price), availability: stockUrl(p.inStock), ...refurb, seller };
  }
  return {
    '@context': 'https://schema.org', '@type': 'Product', '@id': `${url}#product`, name: p.title,
    description: truncate(p.description || p.title, 4000), sku: String(p.id), url,
    ...(p.model ? { model: p.model } : {}), ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand } } : {}),
    ...(p.category ? { category: p.category.name } : {}), ...(photos.length ? { image: photos } : {}), ...(offers ? { offers } : {}),
  };
}
