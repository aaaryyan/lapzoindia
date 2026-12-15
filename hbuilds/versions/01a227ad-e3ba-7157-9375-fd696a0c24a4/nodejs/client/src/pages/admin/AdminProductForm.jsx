import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch.js';
import { api, errorMessage } from '../../api/client.js';
import { ErrorBox, Field, PageLoader } from '../../components/ui.jsx';

const blank = { title: '', brand: '', model: '', categoryId: '', price: '', stock: '0', description: '', isActive: true };

export default function AdminProductForm() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const cats = useFetch('/admin/categories');
  const existing = useFetch(editing ? `/admin/products/${id}` : null);
  const [f, setF] = useState(blank);
  const [specs, setSpecs] = useState([{ k: '', v: '' }]);
  const [variants, setVariants] = useState([]); // options: [{id?, label, price, stock, isActive, specs:[{k,v}]}]
  const [images, setImages] = useState([]); // saved: [{id,url}]
  const [files, setFiles] = useState([]); // new File[]
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = existing.data?.product;
    if (!p) return;
    setF({ title: p.title, brand: p.brand || '', model: p.model || '', categoryId: p.category?.id ? String(p.category.id) : '', price: String(p.price), stock: String(p.stock), description: p.description, isActive: p.isActive });
    const rows = Object.entries(p.specs || {}).map(([k, v]) => ({ k, v }));
    setSpecs(rows.length ? rows : [{ k: '', v: '' }]);
    setImages(p.images);
    setVariants((p.variants || []).map((v) => ({ id: v.id, label: v.label, price: String(v.price), stock: String(v.stock), isActive: v.isActive,
      specs: Object.entries(v.specs || {}).map(([k, val]) => ({ k, v: val })) })));
  }, [existing.data]);

  if (editing && existing.loading) return <PageLoader />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const setVar = (i, patchObj) => setVariants(variants.map((v, n) => (n === i ? { ...v, ...patchObj } : v)));
  const setVarSpec = (i, j, key, val) => setVar(i, { specs: variants[i].specs.map((s, n) => (n === j ? { ...s, [key]: val } : s)) });
  const addVariant = () => setVariants([...variants, { label: '', price: '', stock: '0', isActive: true, specs: [{ k: 'RAM', v: '' }, { k: 'Storage', v: '' }] }]);
  const moveVar = (i, dir) => { const j = i + dir; if (j < 0 || j >= variants.length) return; const next = [...variants]; [next[i], next[j]] = [next[j], next[i]]; setVariants(next); };
  const setSpec = (i, key, val) => setSpecs(specs.map((s, n) => (n === i ? { ...s, [key]: val } : s)));

  const move = async (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    setImages(next);
    try { await api.put(`/admin/products/${id}/images/order`, { ids: next.map((x) => x.id) }); } catch (e) { setError(errorMessage(e)); }
  };
  const removeImage = async (img) => {
    if (!window.confirm('Delete this image?')) return;
    try { await api.del(`/admin/images/${img.id}`); setImages(images.filter((x) => x.id !== img.id)); } catch (e) { setError(errorMessage(e)); }
  };

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    const body = {
      title: f.title, brand: f.brand || null, model: f.model || null, categoryId: f.categoryId ? Number(f.categoryId) : null,
      description: f.description, isActive: f.isActive,
      // With options, price and stock come from the options; without, from the two fields above
      ...(variants.length ? {} : { price: Number(f.price), stock: parseInt(f.stock, 10) }),
      variants: variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}), label: v.label.trim(), price: Number(v.price), stock: parseInt(v.stock, 10) || 0, isActive: v.isActive,
        specs: Object.fromEntries(v.specs.filter((s) => s.k.trim()).map((s) => [s.k.trim(), s.v.trim()])),
      })),
      specs: Object.fromEntries(specs.filter((s) => s.k.trim()).map((s) => [s.k.trim(), s.v.trim()])),
    };
    try {
      const { product } = editing ? await api.put(`/admin/products/${id}`, body) : await api.post('/admin/products', body);
      if (files.length) {
        const form = new FormData();
        files.forEach((file) => form.append('images', file));
        try { await api.upload(`/admin/products/${product.id}/images`, form); }
        catch (ue) { setError(`Product saved, but images failed: ${errorMessage(ue)}`); setBusy(false); if (!editing) nav(`/admin/products/${product.id}`, { replace: true }); return; }
      }
      nav('/admin/products');
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  };

  return (
    <>
      <p><Link className="link" to="/admin/products">← Products</Link></p>
      <h1>{editing ? 'Edit product' : 'Add product'}</h1>
      <ErrorBox>{error}</ErrorBox>
      <form onSubmit={submit} className="panel product-form">
        <div className="form-grid">
          <Field label="Title"><input required minLength={3} value={f.title} onChange={set('title')} /></Field>
          <Field label="Category">
            <select value={f.categoryId} onChange={set('categoryId')}>
              <option value="">Uncategorised</option>
              {cats.data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Brand"><input value={f.brand} onChange={set('brand')} /></Field>
          <Field label="Model"><input value={f.model} onChange={set('model')} /></Field>
          {variants.length === 0 ? (
            <>
              <Field label="Price (₹, GST inclusive)"><input required type="number" min="0" step="0.01" value={f.price} onChange={set('price')} /></Field>
              <Field label="Stock quantity"><input required type="number" min="0" step="1" value={f.stock} onChange={set('stock')} /></Field>
            </>
          ) : <p className="muted small opt-note">Price and stock are set for each option below. The shop shows the lowest price as "From".</p>}
        </div>
        <Field label="Description"><textarea rows="6" value={f.description} onChange={set('description')} /></Field>

        <h3>Specifications</h3>
        {specs.map((s, i) => (
          <div className="spec-row" key={i}>
            <input placeholder="e.g. RAM" value={s.k} onChange={(e) => setSpec(i, 'k', e.target.value)} />
            <input placeholder="e.g. 16 GB DDR4" value={s.v} onChange={(e) => setSpec(i, 'v', e.target.value)} />
            <button type="button" className="link-btn danger" onClick={() => setSpecs(specs.length > 1 ? specs.filter((_, n) => n !== i) : [{ k: '', v: '' }])}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSpecs([...specs, { k: '', v: '' }])}>+ Add specification</button>

        <h3>Options with different prices (optional)</h3>
        <p className="muted small">Sell the same laptop in different specifications, for example 8 GB / 256 GB and 16 GB / 512 GB, each with its own price and stock. Customers choose one on the product page. Leave empty for a single price.</p>
        {variants.map((v, i) => (
          <div className="opt-card" key={v.id || `new-${i}`}>
            <div className="opt-head">
              <strong>Option {i + 1}</strong>
              <span className="opt-actions">
                <button type="button" onClick={() => moveVar(i, -1)} disabled={i === 0} aria-label="Move option up">↑</button>
                <button type="button" onClick={() => moveVar(i, 1)} disabled={i === variants.length - 1} aria-label="Move option down">↓</button>
                <button type="button" className="link-btn danger" onClick={() => setVariants(variants.filter((_, n) => n !== i))}>Remove option</button>
              </span>
            </div>
            <div className="form-grid">
              <Field label="Name shown to customers"><input required maxLength={80} placeholder="e.g. 16 GB RAM / 512 GB SSD" value={v.label} onChange={(e) => setVar(i, { label: e.target.value })} /></Field>
              <Field label="Price (₹, GST inclusive)" hint="Leave empty or 0 to show “Price on request”"><input type="number" min="0" step="0.01" value={v.price} onChange={(e) => setVar(i, { price: e.target.value })} /></Field>
              <Field label="Stock quantity"><input required type="number" min="0" step="1" value={v.stock} onChange={(e) => setVar(i, { stock: e.target.value })} /></Field>
            </div>
            <label className="check"><input type="checkbox" checked={v.isActive} onChange={(e) => setVar(i, { isActive: e.target.checked })} /> Show this option in the shop</label>
            <p className="muted small">Specifications that differ for this option (they replace the matching rows in the product's specifications):</p>
            {v.specs.map((s, j) => (
              <div className="spec-row" key={j}>
                <input placeholder="e.g. RAM" value={s.k} onChange={(e) => setVarSpec(i, j, 'k', e.target.value)} />
                <input placeholder="e.g. 16 GB DDR4" value={s.v} onChange={(e) => setVarSpec(i, j, 'v', e.target.value)} />
                <button type="button" className="link-btn danger" onClick={() => setVar(i, { specs: v.specs.length > 1 ? v.specs.filter((_, n) => n !== j) : [{ k: '', v: '' }] })}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVar(i, { specs: [...v.specs, { k: '', v: '' }] })}>+ Add specification</button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" onClick={addVariant}>+ Add an option</button>

        <h3>Images</h3>
        <p className="muted small">JPG, PNG or WEBP, up to 5 MB each. The first image is the cover.</p>
        <div className="img-grid">
          {images.map((img, i) => (
            <div className="img-tile" key={img.id}>
              <img src={img.url} alt="" />
              <div>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">←</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="Move later">→</button>
                <button type="button" onClick={() => removeImage(img)} aria-label="Delete image">✕</button>
              </div>
            </div>
          ))}
          {files.map((file, i) => (
            <div className="img-tile new" key={file.name + i}>
              <img src={URL.createObjectURL(file)} alt="" />
              <div><span className="small">New</span><button type="button" onClick={() => setFiles(files.filter((_, n) => n !== i))} aria-label="Remove">✕</button></div>
            </div>
          ))}
        </div>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { setFiles([...files, ...Array.from(e.target.files)].slice(0, 8)); e.target.value = ''; }} />

        <label className="check"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} /> Visible in the shop</label>
        <button className="btn btn-lg" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save product' : 'Create product'}</button>
      </form>
    </>
  );
}
