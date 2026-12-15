import { env, isProd } from './env.js';

// Single source of truth for the website's public identity (used by SSR, sitemap, robots, emails).
const url = (env.SITE_URL || env.CLIENT_URL).replace(/\/+$/, '');
const host = new URL(url).hostname.toLowerCase();
const isLocal = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(host) || host.endsWith('.local');

export const site = {
  name: 'Lapzo India',
  legalName: 'SPS Laptop Parts Pvt. Ltd.',
  url, host,
  // Never let search engines index a local/staging copy of the site
  indexable: !isLocal,
  ssrEnabled: env.ENABLE_SSR ? env.ENABLE_SSR === 'true' : isProd,
};

// The subset that is safe to send to the browser (contains NO secrets)
export const publicSite = () => ({
  name: site.name, legalName: site.legalName, url: site.url, indexable: site.indexable,
  gaId: env.GA_MEASUREMENT_ID || null,
  streetAddress: env.BUSINESS_STREET_ADDRESS || null, postalCode: env.BUSINESS_POSTAL_CODE || null,
  email: env.BUSINESS_EMAIL || null, phone: env.BUSINESS_PHONE || null,
  social: (env.SOCIAL_LINKS || '').split(',').map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s)),
  contactFormEnabled: true,
});
