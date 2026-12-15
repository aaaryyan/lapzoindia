import { Link } from 'react-router-dom';
import { inr } from '../lib/format.js';

export default function ProductCard({ p }) {
  const shown = Number(p.fromPrice ?? p.price);
  const priced = shown > 0;
  const multi = p.variantCount > 1;
  const inStock = p.anyInStock ?? p.inStock;
  const range = multi && p.toPrice != null && p.fromPrice != null && p.toPrice !== p.fromPrice;
  return (
    <Link to={`/product/${p.slug}`} className="card product-card">
      <div className="card-img">
        <img src={p.image || '/placeholder.svg'} alt={p.title} loading="lazy" />
        {priced && !inStock && <span className="tag tag-out">Out of stock</span>}
        {inStock && p.category?.slug === 'laptops' && <span className="tag tag-refurb">Refurbished</span>}
      </div>
      <div className="card-body">
        {p.category && <span className="muted small">{p.category.name}</span>}
        <h3>{p.title}</h3>
        {p.brand && <span className="muted small">{p.brand}</span>}
        <strong className="price">{priced ? `${range ? 'From ' : ''}${inr(shown)}` : 'Price on request'}</strong>
        {multi && <span className="muted small">{p.variantCount} options</span>}
      </div>
    </Link>
  );
}
