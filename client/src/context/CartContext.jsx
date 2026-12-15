import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

// The browser only keeps a convenience copy of the cart (product + quantity).
// Prices and stock are re-fetched from the server, and checkout re-prices everything server-side.
const KEY = 'lapzo_cart_v1';
const MAX_QTY = 10;
const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

const keyOf = (productId, variantId) => (variantId ? `${productId}-${variantId}` : String(productId));
const load = () => {
  try { return (JSON.parse(localStorage.getItem(KEY)) || []).map((i) => ({ ...i, variantId: i.variantId || null, variantLabel: i.variantLabel || null, key: i.key || keyOf(i.productId, i.variantId) })); }
  catch { return []; }
};

export function CartProvider({ children }) {
  // Starts empty so server-rendered and first browser render match; the saved cart is loaded right after.
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => { setItems(load()); setReady(true); }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage unavailable */ }
  }, [items, ready]);

  // `variant` is the chosen specification of a product that has options (null for simple products)
  const add = useCallback((p, qty = 1, variant = null) => {
    setItems((cur) => {
      const price = variant ? variant.price : p.price;
      const stock = variant ? variant.stock : p.stock;
      const key = keyOf(p.id, variant?.id);
      const limit = Math.min(MAX_QTY, stock);
      const snap = { key, productId: p.id, variantId: variant?.id || null, variantLabel: variant?.label || null, slug: p.slug, title: p.title, brand: p.brand || null, price, image: p.image || p.images?.[0] || null, stock };
      const found = cur.find((i) => i.key === key);
      if (found) return cur.map((i) => (i.key === key ? { ...i, ...snap, qty: Math.min(limit, i.qty + qty) } : i));
      return [...cur, { ...snap, qty: Math.min(limit, qty) }];
    });
  }, []);
  const setQty = useCallback((key, qty) =>
    setItems((cur) => cur.map((i) => (i.key === key ? { ...i, qty: Math.max(1, Math.min(MAX_QTY, i.stock, qty)) } : i))), []);
  const remove = useCallback((key) => setItems((cur) => cur.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => setItems([]), []);

  // Refresh price/stock from the server; drop products or options that no longer exist
  const refresh = useCallback(async () => {
    const snapshot = load();
    const fresh = await Promise.all(snapshot.map((i) =>
      api.get(`/products/${i.slug}`).then((d) => d.product).catch((e) => (e.status === 404 ? null : undefined))));
    setItems((cur) => cur.flatMap((i) => {
      const idx = snapshot.findIndex((s) => s.key === i.key);
      const p = fresh[idx];
      if (p === null) return [];
      if (!p) return [i];
      let price = p.price; let stock = p.stock; let label = null;
      if (p.variants?.length) {
        const v = i.variantId ? p.variants.find((x) => x.id === i.variantId) : null;
        if (!v) return []; // the option was removed (or the product now needs one to be chosen)
        price = v.price; stock = v.stock; label = v.label;
      } else if (i.variantId) return [];
      if (!(price > 0)) return []; // no online price any more
      if (stock === 0) return [{ ...i, price, stock: 0, qty: 1, variantLabel: label }];
      return [{ ...i, price, stock, title: p.title, image: p.image, variantLabel: label, qty: Math.min(i.qty, stock, MAX_QTY) }];
    }));
  }, []);

  const value = useMemo(() => ({
    items, ready, add, setQty, remove, clear, refresh,
    count: items.reduce((n, i) => n + i.qty, 0),
    subtotal: items.reduce((n, i) => n + i.price * i.qty, 0),
    hasUnavailable: items.some((i) => i.stock === 0),
  }), [items, ready, add, setQty, remove, clear, refresh]);

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}
