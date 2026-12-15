import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';
import ProductCard from '../components/ProductCard.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { Empty, ErrorBox, Spinner } from '../components/ui.jsx';
import { Seo } from '../lib/head.jsx';

// Page copy for known categories (unknown ones fall back to a generic, still unique, description)
const COPY = {
  all: { h1: 'Shop the Catalogue', title: 'Laptops, Laptop Motherboards & Screens | Catalogue | Lapzo India',
    desc: 'Browse the full Lapzo India catalogue: refurbished laptops, laptop motherboards and replacement laptop screens. Search by brand and price, and pay securely online.',
    intro: 'Browse every laptop, motherboard and screen we sell. Use the filters to narrow by category, brand or price.' },
  laptops: { h1: 'Refurbished Laptops', title: 'Refurbished Laptops: Dell, HP & Lenovo | Lapzo India',
    desc: 'Shop refurbished business laptops from Dell, HP and Lenovo at Lapzo India, Nehru Place, New Delhi. Compare specifications and pay securely online.',
    intro: 'Refurbished business laptops from Dell, HP and Lenovo, each listed with its processor, memory, storage and ports so you can compare with confidence.' },
  screens: { h1: 'Laptop Screens', title: 'Laptop Replacement Screens & Panels | Lapzo India',
    desc: 'Replacement laptop screens and panels with their size, resolution and connector listed. Match the part number on your old screen and order online from Lapzo India.',
    intro: 'Replacement laptop screens listed by size, resolution and connector. Always match the panel part number printed on the back of your current screen.' },
  motherboards: { h1: 'Laptop Motherboards', title: 'Laptop Motherboards | Lapzo India',
    desc: 'Laptop motherboards matched to specific laptop models from Lapzo India, Nehru Place, New Delhi. Check the model number and order securely online.',
    intro: 'Laptop motherboards matched to specific laptop models. Check your laptop’s exact model number before ordering.' },
};
COPY['memory-storage'] = { h1: 'Laptop RAM & SSD', title: 'Laptop RAM and SSD Upgrades | Lapzo India',
  desc: 'Laptop memory (RAM) modules and SSD storage upgrades from Lapzo India, Nehru Place, New Delhi. Check the memory type your laptop supports before ordering.',
  intro: 'Laptop RAM modules and solid state drives to speed up or upgrade your laptop. Check which memory type (DDR3 or DDR4) your laptop supports before ordering.' };
const FILTER_KEYS = ['q', 'brand', 'minPrice', 'maxPrice', 'inStock', 'sort'];

// Previous / 1 ... 4 5 [6] 7 8 ... 63 / Next
function Pager({ page, pages, go }) {
  const nums = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav className="pager" aria-label="Pages">
      <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => go(page - 1)}>← Previous</button>
      <span className="pager-nums">
        {nums.map((n, i) => (
          <span key={n}>
            {i > 0 && n - nums[i - 1] > 1 && <span className="pager-gap">…</span>}
            <button type="button" className={n === page ? 'on' : ''} aria-current={n === page ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => go(n)}>{n}</button>
          </span>
        ))}
      </span>
      <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => go(page + 1)}>Next →</button>
    </nav>
  );
}

export default function Catalogue() {
  const { slug } = useParams();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const apiParams = new URLSearchParams(sp);
  if (slug) apiParams.set('category', slug);
  const qs = apiParams.toString();
  const { data, loading, error } = useFetch(`/products?${qs}`);
  const cats = useFetch('/categories');
  const brands = useFetch('/brands');
  const [q, setQ] = useState(sp.get('q') || '');
  const [min, setMin] = useState(sp.get('minPrice') || '');
  const [max, setMax] = useState(sp.get('maxPrice') || '');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => { setQ(sp.get('q') || ''); setMin(sp.get('minPrice') || ''); setMax(sp.get('maxPrice') || ''); }, [sp.toString()]); // eslint-disable-line

  const set = (updates) => {
    const n = new URLSearchParams(sp);
    Object.entries(updates).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    if (!('page' in updates)) n.delete('page');
    setSp(n);
  };
  const applyForm = (e) => { e.preventDefault(); set({ q: q.trim(), minPrice: min, maxPrice: max }); setShowFilters(false); };
  const active = slug || sp.get('category');
  const activeBrand = sp.get('brand');
  const page = Number(sp.get('page') || 1);

  const category = cats.data?.categories.find((c) => c.slug === active);
  const copy = COPY[active] || (active
    ? { h1: category?.name || 'Products', title: `${category?.name || 'Products'} | Lapzo India`, desc: `Browse ${(category?.name || 'products').toLowerCase()} from Lapzo India, Nehru Place, New Delhi. Pay securely online.`, intro: '' }
    : COPY.all);
  const base = slug ? `/category/${slug}` : '/catalogue';
  const filtered = FILTER_KEYS.some((k) => sp.get(k));
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Catalogue', path: '/catalogue' }, ...(slug ? [{ name: copy.h1, path: base }] : [])];
  const empty = !!data && data.total === 0;

  return (
    <div className="container section">
      <Seo
        title={page > 1 && !filtered ? `${copy.title} (Page ${page})` : copy.title} description={copy.desc}
        path={page > 1 && !filtered ? `${base}?page=${page}` : base} crumbs={crumbs} noindex={filtered || (!!slug && empty)}
      />
      <Breadcrumbs crumbs={crumbs} />
      <div className="section-head">
        <h1>{copy.h1}</h1>
        <button className="btn btn-ghost filter-toggle" onClick={() => setShowFilters(!showFilters)}>Filters</button>
      </div>
      {copy.intro && <p className="cat-intro">{copy.intro}</p>}

      <div className="catalogue">
        <aside className={`filters ${showFilters ? 'open' : ''}`}>
          <form onSubmit={applyForm}>
            <label className="field"><span>Search</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, brand or model" />
            </label>
            <div className="field"><span>Category</span>
              <div className="chips">
                <Link className={!active ? 'chip on' : 'chip'} to="/catalogue">All</Link>
                {cats.data?.categories.map((c) => (
                  <Link key={c.id} className={active === c.slug ? 'chip on' : 'chip'} to={`/category/${c.slug}`}>{c.name}</Link>
                ))}
              </div>
            </div>
            {brands.data?.brands.length > 1 && (
              <div className="field"><span>Brand</span>
                <div className="chips">
                  <button type="button" className={!activeBrand ? 'chip on' : 'chip'} onClick={() => set({ brand: '' })}>All</button>
                  {brands.data.brands.map((b) => (
                    <button type="button" key={b} className={activeBrand === b ? 'chip on' : 'chip'} onClick={() => set({ brand: b })}>{b}</button>
                  ))}
                </div>
              </div>
            )}
            <div className="field"><span>Price (₹)</span>
              <div className="row2">
                <input type="number" min="0" inputMode="numeric" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minimum price" />
                <input type="number" min="0" inputMode="numeric" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} aria-label="Maximum price" />
              </div>
            </div>
            <label className="check"><input type="checkbox" checked={sp.get('inStock') === 'true'} onChange={(e) => set({ inStock: e.target.checked ? 'true' : '' })} /> In stock only</label>
            <label className="field"><span>Sort by</span>
              <select value={sp.get('sort') || 'newest'} onChange={(e) => set({ sort: e.target.value })}>
                <option value="newest">Newest</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
              </select>
            </label>
            <button className="btn btn-block">Apply</button>
            {sp.toString() && <button type="button" className="link-btn" onClick={() => (slug ? nav(base) : setSp({}))}>Clear all filters</button>}
          </form>
        </aside>

        <div>
          <ErrorBox>{error && 'Could not load products. Please adjust your filters or try again.'}</ErrorBox>
          {loading ? <div className="center-pad"><Spinner /></div> : data && (
            <>
              <p className="muted small">{data.total} {data.total === 1 ? 'product' : 'products'}</p>
              {data.products.length === 0 ? (
                <Empty title="No products found" text={slug ? 'This category has no products yet. Please check back soon.' : 'Try a different search or clear the filters.'} to="/catalogue" cta="View all products" />
              ) : (
                <div className="grid">{data.products.map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}</div>
              )}
              {data.pages > 1 && <Pager page={page} pages={data.pages} go={(n) => set({ page: String(n) })} />}
            </>
          )}
          <nav className="more-links" aria-label="Explore more">
            <h2>Explore more</h2>
            <ul>
              {cats.data?.categories.filter((c) => c.slug !== active).map((c) => <li key={c.id}><Link className="link" to={`/category/${c.slug}`}>{c.name}</Link></li>)}
              {active && <li><Link className="link" to="/catalogue">All products</Link></li>}
              <li><Link className="link" to="/about">About Lapzo India</Link></li>
              <li><Link className="link" to="/contact">Ask us a question</Link></li>
            </ul>
          </nav>
        </div>
      </div>
    </div>
  );
}
