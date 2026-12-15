import { listCategories, listBrands, listProducts, getProductBySlug, getCategory } from '../services/catalogData.js';

// Each loader returns the same JSON the browser would fetch from /api, keyed by the API path the page uses.
// The page then renders with real content on the server and the browser reuses it without refetching.
const common = async () => ({ '/categories': await listCategories() });

export const loaders = {
  common,
  home: async () => ({ data: {
    ...(await common()), '/brands': await listBrands(),
    '/products?category=laptops&limit=8&sort=newest': await listProducts({ category: 'laptops', limit: 8, sort: 'newest' }),
  } }),
  about: async () => ({ data: await common() }),
  contact: async () => ({ data: await common() }),
  privacy: async () => ({ data: await common() }),
  catalogue: async (url) => listing(url, null),
  category: async (url, { slug }) => listing(url, slug),
  product: async (_url, { slug }) => {
    const found = await getProductBySlug(slug);
    if (!found) return { notFound: true, data: await common() };
    return { data: { ...(await common()), [`/products/${slug}`]: found } };
  },
};

async function listing(url, slug) {
  const sp = new URLSearchParams(url.search);
  if (slug) {
    if (!(await getCategory(slug))) return { notFound: true, data: await common() };
    sp.set('category', slug);
  }
  const data = { ...(await common()), '/brands': await listBrands() };
  try { data[`/products?${sp.toString()}`] = await listProducts(Object.fromEntries(sp)); } catch { /* invalid filter: the browser shows the error */ }
  return { data };
}
