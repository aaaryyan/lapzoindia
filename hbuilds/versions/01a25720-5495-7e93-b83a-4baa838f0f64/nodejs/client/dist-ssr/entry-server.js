import { jsx, jsxs, Fragment } from "react/jsx-runtime";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server.mjs";
import { Link, useLocation, Outlet, useNavigate, NavLink, Navigate, useParams, useSearchParams, Routes, Route } from "react-router-dom";
import { createContext, useState, useEffect, useCallback, useMemo, useContext, useRef, Fragment as Fragment$1 } from "react";
class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
async function request(path, { method = "GET", body, form } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : void 0,
    body: form ?? (body ? JSON.stringify(body) : void 0)
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
  }
  if (!res.ok) throw new ApiError(res.status, (data == null ? void 0 : data.error) || "Something went wrong", data == null ? void 0 : data.details);
  return data;
}
const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: "POST", body }),
  put: (p, body) => request(p, { method: "PUT", body }),
  patch: (p, body) => request(p, { method: "PATCH", body }),
  del: (p) => request(p, { method: "DELETE" }),
  upload: (p, form) => request(p, { method: "POST", form })
};
function errorMessage(e) {
  var _a;
  if ((_a = e == null ? void 0 : e.details) == null ? void 0 : _a.length) return e.details.map((d) => `${d.field}: ${d.message}`).join(" · ");
  return (e == null ? void 0 : e.message) || "Something went wrong";
}
const AuthCtx = createContext(null);
const useAuth = () => useContext(AuthCtx);
function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get("/auth/me").then((d) => setUser(d.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);
  const login = useCallback(async (email, password) => setUser((await api.post("/auth/login", { email, password })).user), []);
  const register = useCallback(async (data) => setUser((await api.post("/auth/register", data)).user), []);
  const logout = useCallback(async () => {
    await api.post("/auth/logout").catch(() => {
    });
    setUser(null);
  }, []);
  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return /* @__PURE__ */ jsx(AuthCtx.Provider, { value, children });
}
function supportsWebGL() {
  var _a;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    (_a = gl == null ? void 0 : gl.getExtension("WEBGL_lose_context")) == null ? void 0 : _a.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
function Backdrop3D() {
  const ref = useRef(null);
  useEffect(() => {
    var _a;
    if (((_a = navigator.connection) == null ? void 0 : _a.saveData) || !supportsWebGL()) return void 0;
    let api2;
    let cancelled = false;
    import("./assets/backdropScene-DgC2I5t_.js").then((m) => {
      var _a2;
      if (cancelled || !ref.current) return;
      try {
        api2 = m.mountBackdrop(ref.current, { reducedMotion: !!((_a2 = window.matchMedia) == null ? void 0 : _a2.call(window, "(prefers-reduced-motion: reduce)").matches) });
      } catch (e) {
        console.warn("3D backdrop disabled:", e.message);
      }
    }).catch(() => {
    });
    return () => {
      cancelled = true;
      api2 == null ? void 0 : api2.dispose();
    };
  }, []);
  return /* @__PURE__ */ jsx("div", { className: "backdrop-3d", ref, "aria-hidden": "true" });
}
const DEFAULT_SITE = {
  name: "Lapzo India",
  legalName: "SPS Laptop Parts Pvt. Ltd.",
  url: typeof window !== "undefined" ? window.location.origin : "http://localhost:5173",
  indexable: false,
  gaId: null,
  email: null,
  phone: null,
  streetAddress: null,
  postalCode: null,
  social: []
};
const SiteCtx = createContext(DEFAULT_SITE);
const SiteProvider = ({ site, children }) => /* @__PURE__ */ jsx(SiteCtx.Provider, { value: site, children });
const useSite = () => useContext(SiteCtx);
const KEY$2 = "lapzo_consent_v1";
const TX_KEY = "lapzo_ga_purchases";
let gaId = null;
let loaded = false;
const getConsent = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY$2));
  } catch {
    return null;
  }
};
function initAnalytics(id) {
  var _a;
  gaId = id || null;
  if (gaId && ((_a = getConsent()) == null ? void 0 : _a.analytics) === true) load$1();
}
function load$1() {
  if (!gaId) return;
  window[`ga-disable-${gaId}`] = false;
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  window.gtag("js", /* @__PURE__ */ new Date());
  window.gtag("config", gaId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  document.head.appendChild(s);
}
function disable() {
  if (gaId) window[`ga-disable-${gaId}`] = true;
  document.cookie.split(";").map((c) => c.trim().split("=")[0]).filter((n) => /^_ga(_|$)/.test(n)).forEach((n) => {
    document.cookie = `${n}=; Max-Age=0; path=/`;
    document.cookie = `${n}=; Max-Age=0; path=/; domain=.${location.hostname.replace(/^www\./, "")}`;
  });
}
function setConsent(analytics) {
  try {
    localStorage.setItem(KEY$2, JSON.stringify({ analytics: !!analytics, at: Date.now() }));
  } catch {
  }
  if (analytics) load$1();
  else disable();
  window.dispatchEvent(new Event("lapzo:consent-changed"));
}
const active = () => {
  var _a;
  return !!gaId && loaded && ((_a = getConsent()) == null ? void 0 : _a.analytics) === true && !location.pathname.startsWith("/admin");
};
const cleanPath = (p) => p.replace(/^\/account\/orders\/\d+/, "/account/orders/:id").split("?")[0];
function track(event, params = {}) {
  if (active()) window.gtag("event", event, params);
}
function pageView(path, title) {
  const p = cleanPath(path);
  track("page_view", { page_path: p, page_title: title, page_location: `${location.origin}${p}` });
}
const item = (p, qty = 1) => {
  var _a;
  return { item_id: String(p.id ?? p.productId), item_name: p.title, item_variant: p.variantLabel || void 0, item_brand: p.brand || void 0, item_category: ((_a = p.category) == null ? void 0 : _a.name) || void 0, price: Number(p.price), quantity: qty };
};
const money = (v) => Number(Number(v).toFixed(2));
const removeFromCart = (i) => track("remove_from_cart", { currency: "INR", value: money(i.price * i.qty), items: [item(i, i.qty)] });
const beginCheckout = (items, value) => track("begin_checkout", { currency: "INR", value: money(value), items: items.map((i) => item(i, i.qty)) });
const leadSent = () => track("generate_lead", { form: "contact" });
function purchase(order) {
  if (!active() || order.paymentStatus !== "paid") return false;
  let sent = [];
  try {
    sent = JSON.parse(localStorage.getItem(TX_KEY)) || [];
  } catch {
  }
  if (sent.includes(order.orderNo)) return false;
  track("purchase", {
    transaction_id: order.orderNo,
    currency: "INR",
    value: money(order.total),
    shipping: money(order.shipping),
    items: order.items.map((i) => item({ productId: i.productId, title: i.title, price: i.price, variantLabel: i.variant }, i.quantity))
  });
  try {
    localStorage.setItem(TX_KEY, JSON.stringify([...sent, order.orderNo].slice(-50)));
  } catch {
  }
  return true;
}
function CookieConsent() {
  const site = useSite();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!site.gaId) return void 0;
    initAnalytics(site.gaId);
    if (getConsent() === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener("lapzo:open-consent", reopen);
    return () => window.removeEventListener("lapzo:open-consent", reopen);
  }, [site.gaId]);
  if (!site.gaId || !open) return null;
  const choose = (yes) => {
    setConsent(yes);
    setOpen(false);
    if (yes) pageView(window.location.pathname, document.title);
  };
  return /* @__PURE__ */ jsxs("div", { className: "consent", role: "dialog", "aria-live": "polite", "aria-label": "Cookie preferences", children: [
    /* @__PURE__ */ jsxs("p", { children: [
      "We use essential cookies to keep you signed in and your cart working. With your permission we also use Google Analytics to understand how the site is used. It never receives your name, contact details or payment information.",
      " ",
      /* @__PURE__ */ jsx(Link, { to: "/privacy-policy#cookies", className: "link", children: "Learn more" })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "consent-actions", children: [
      /* @__PURE__ */ jsx("button", { className: "btn btn-ghost btn-sm", onClick: () => choose(false), children: "Essential only" }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-sm", onClick: () => choose(true), children: "Accept analytics" })
    ] })
  ] });
}
const KEY$1 = "lapzo_theme";
function getTheme() {
  return typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}
function applyTheme(theme, remember = true) {
  var _a, _b;
  document.documentElement.setAttribute("data-theme", theme);
  if (remember) {
    try {
      localStorage.setItem(KEY$1, theme);
    } catch {
    }
  }
  (_a = document.querySelector('meta[name="theme-color"]')) == null ? void 0 : _a.setAttribute("content", theme === "light" ? "#faf6ef" : "#000000");
  (_b = document.querySelector('meta[name="color-scheme"]')) == null ? void 0 : _b.setAttribute("content", theme);
  window.dispatchEvent(new CustomEvent("lapzo:theme", { detail: theme }));
}
const hasSavedTheme = () => {
  try {
    return !!localStorage.getItem(KEY$1);
  } catch {
    return false;
  }
};
const Sun = () => /* @__PURE__ */ jsxs("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
  /* @__PURE__ */ jsx("circle", { cx: "12", cy: "12", r: "4.2" }),
  /* @__PURE__ */ jsx("path", { d: "M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" })
] });
const Moon = () => /* @__PURE__ */ jsx("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ jsx("path", { d: "M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z" }) });
function ThemeToggle({ label = false }) {
  const [theme, setTheme] = useState(null);
  useEffect(() => {
    var _a, _b;
    setTheme(getTheme());
    const sync = (e) => setTheme(e.detail);
    window.addEventListener("lapzo:theme", sync);
    const mq = (_a = window.matchMedia) == null ? void 0 : _a.call(window, "(prefers-color-scheme: dark)");
    const follow = (e) => {
      if (!hasSavedTheme()) applyTheme(e.matches ? "dark" : "light", false);
    };
    (_b = mq == null ? void 0 : mq.addEventListener) == null ? void 0 : _b.call(mq, "change", follow);
    return () => {
      var _a2;
      window.removeEventListener("lapzo:theme", sync);
      (_a2 = mq == null ? void 0 : mq.removeEventListener) == null ? void 0 : _a2.call(mq, "change", follow);
    };
  }, []);
  const next = theme === "light" ? "dark" : "light";
  return /* @__PURE__ */ jsxs(
    "button",
    {
      type: "button",
      className: "theme-btn",
      onClick: () => theme && applyTheme(next),
      "aria-label": theme ? `Switch to ${next} mode` : "Switch colour theme",
      title: theme ? `Switch to ${next} mode` : "Switch colour theme",
      children: [
        theme === "light" ? /* @__PURE__ */ jsx(Moon, {}) : /* @__PURE__ */ jsx(Sun, {}),
        label && /* @__PURE__ */ jsx("span", { children: theme === "light" ? "Dark mode" : "Light mode" })
      ]
    }
  );
}
const DataCtx = createContext(null);
const DataProvider = ({ data, children }) => /* @__PURE__ */ jsx(DataCtx.Provider, { value: data, children });
function useFetch(path) {
  const preload = useContext(DataCtx);
  const seed = useRef(path && preload ? preload[path] : void 0);
  const [state, setState] = useState(() => seed.current ? { data: seed.current, loading: false, error: null } : { data: null, loading: !!path, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return void 0;
    if (seed.current) {
      seed.current = void 0;
      if (preload) delete preload[path];
      return void 0;
    }
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api.get(path).then((data) => live && setState({ data, loading: false, error: null })).catch((error) => live && setState({ data: null, loading: false, error }));
    return () => {
      live = false;
    };
  }, [path, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
const KEY = "lapzo_cart_v1";
const MAX_QTY = 10;
const CartCtx = createContext(null);
const useCart = () => useContext(CartCtx);
const keyOf = (productId, variantId) => variantId ? `${productId}-${variantId}` : String(productId);
const load = () => {
  try {
    return (JSON.parse(localStorage.getItem(KEY)) || []).map((i) => ({ ...i, variantId: i.variantId || null, variantLabel: i.variantLabel || null, key: i.key || keyOf(i.productId, i.variantId) }));
  } catch {
    return [];
  }
};
function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setItems(load());
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
    }
  }, [items, ready]);
  const add = useCallback((p, qty = 1, variant = null) => {
    setItems((cur) => {
      var _a;
      const price = variant ? variant.price : p.price;
      const stock = variant ? variant.stock : p.stock;
      const key = keyOf(p.id, variant == null ? void 0 : variant.id);
      const limit = Math.min(MAX_QTY, stock);
      const snap = { key, productId: p.id, variantId: (variant == null ? void 0 : variant.id) || null, variantLabel: (variant == null ? void 0 : variant.label) || null, slug: p.slug, title: p.title, brand: p.brand || null, price, image: p.image || ((_a = p.images) == null ? void 0 : _a[0]) || null, stock };
      const found = cur.find((i) => i.key === key);
      if (found) return cur.map((i) => i.key === key ? { ...i, ...snap, qty: Math.min(limit, i.qty + qty) } : i);
      return [...cur, { ...snap, qty: Math.min(limit, qty) }];
    });
  }, []);
  const setQty = useCallback((key, qty) => setItems((cur) => cur.map((i) => i.key === key ? { ...i, qty: Math.max(1, Math.min(MAX_QTY, i.stock, qty)) } : i)), []);
  const remove = useCallback((key) => setItems((cur) => cur.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => setItems([]), []);
  const refresh = useCallback(async () => {
    const snapshot = load();
    const fresh = await Promise.all(snapshot.map((i) => api.get(`/products/${i.slug}`).then((d) => d.product).catch((e) => e.status === 404 ? null : void 0)));
    setItems((cur) => cur.flatMap((i) => {
      var _a;
      const idx = snapshot.findIndex((s) => s.key === i.key);
      const p = fresh[idx];
      if (p === null) return [];
      if (!p) return [i];
      let price = p.price;
      let stock = p.stock;
      let label = null;
      if ((_a = p.variants) == null ? void 0 : _a.length) {
        const v = i.variantId ? p.variants.find((x) => x.id === i.variantId) : null;
        if (!v) return [];
        price = v.price;
        stock = v.stock;
        label = v.label;
      } else if (i.variantId) return [];
      if (!(price > 0)) return [];
      if (stock === 0) return [{ ...i, price, stock: 0, qty: 1, variantLabel: label }];
      return [{ ...i, price, stock, title: p.title, image: p.image, variantLabel: label, qty: Math.min(i.qty, stock, MAX_QTY) }];
    }));
  }, []);
  const value = useMemo(() => ({
    items,
    ready,
    add,
    setQty,
    remove,
    clear,
    refresh,
    count: items.reduce((n, i) => n + i.qty, 0),
    subtotal: items.reduce((n, i) => n + i.price * i.qty, 0),
    hasUnavailable: items.some((i) => i.stock === 0)
  }), [items, ready, add, setQty, remove, clear, refresh]);
  return /* @__PURE__ */ jsx(CartCtx.Provider, { value, children });
}
const Icon = ({ d, size: size2 = 22 }) => /* @__PURE__ */ jsx("svg", { width: size2, height: size2, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ jsx("path", { d }) });
const ICONS = {
  cart: "M3 4h2l2.4 11h10.2L20 7H6.2M9 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z",
  user: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  search: "M21 21l-4.3-4.3M11 18a7 7 0 100-14 7 7 0 000 14z"
};
function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [loc.pathname]);
  const submit = (e) => {
    e.preventDefault();
    nav(`/catalogue${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
    setQ("");
  };
  return /* @__PURE__ */ jsx("header", { className: "nav", children: /* @__PURE__ */ jsxs("div", { className: "container nav-inner", children: [
    /* @__PURE__ */ jsxs(Link, { to: "/", className: "logo", "aria-label": "Lapzo India home", children: [
      "LAPZO",
      /* @__PURE__ */ jsx("span", { children: "." })
    ] }),
    /* @__PURE__ */ jsxs("nav", { className: `nav-links ${open ? "open" : ""}`, children: [
      /* @__PURE__ */ jsx(NavLink, { to: "/", end: true, children: "Home" }),
      /* @__PURE__ */ jsx(NavLink, { to: "/catalogue", children: "Catalogue" }),
      /* @__PURE__ */ jsx(NavLink, { to: "/about", children: "About" }),
      /* @__PURE__ */ jsx(NavLink, { to: "/contact", children: "Contact" }),
      /* @__PURE__ */ jsxs("form", { className: "nav-search", onSubmit: submit, role: "search", children: [
        /* @__PURE__ */ jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search products", "aria-label": "Search products" }),
        /* @__PURE__ */ jsx("button", { "aria-label": "Search", children: /* @__PURE__ */ jsx(Icon, { d: ICONS.search, size: 18 }) })
      ] })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "nav-actions", children: [
      /* @__PURE__ */ jsx(ThemeToggle, {}),
      user ? /* @__PURE__ */ jsxs("div", { className: "acct", children: [
        /* @__PURE__ */ jsx(Link, { to: "/account/orders", className: "icon-btn", "aria-label": "My account", children: /* @__PURE__ */ jsx(Icon, { d: ICONS.user }) }),
        /* @__PURE__ */ jsx("button", { className: "link-btn hide-sm", onClick: logout, children: "Logout" })
      ] }) : /* @__PURE__ */ jsx(Link, { to: "/login", className: "icon-btn", "aria-label": "Login", children: /* @__PURE__ */ jsx(Icon, { d: ICONS.user }) }),
      /* @__PURE__ */ jsxs(Link, { to: "/cart", className: "icon-btn cart-btn", "aria-label": `Cart, ${count} items`, children: [
        /* @__PURE__ */ jsx(Icon, { d: ICONS.cart }),
        count > 0 && /* @__PURE__ */ jsx("b", { children: count })
      ] }),
      /* @__PURE__ */ jsx("button", { className: "icon-btn menu-btn", onClick: () => setOpen(!open), "aria-label": "Menu", "aria-expanded": open, children: /* @__PURE__ */ jsx(Icon, { d: open ? ICONS.close : ICONS.menu }) })
    ] })
  ] }) });
}
function Footer() {
  var _a;
  const site = useSite();
  const cats = useFetch("/categories");
  return /* @__PURE__ */ jsxs("footer", { className: "footer", children: [
    /* @__PURE__ */ jsxs("div", { className: "container footer-grid", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsxs("div", { className: "logo", children: [
          "LAPZO",
          /* @__PURE__ */ jsx("span", { children: "." })
        ] }),
        /* @__PURE__ */ jsx("p", { children: "Laptops, laptop motherboards and screens from Nehru Place, New Delhi." })
      ] }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("h4", { children: "Shop" }),
        /* @__PURE__ */ jsx(Link, { to: "/catalogue", children: "All products" }),
        (_a = cats.data) == null ? void 0 : _a.categories.map((c) => /* @__PURE__ */ jsx(Link, { to: `/category/${c.slug}`, children: c.name }, c.id)),
        /* @__PURE__ */ jsx(Link, { to: "/cart", children: "Cart" }),
        /* @__PURE__ */ jsx(Link, { to: "/account/orders", children: "My orders" })
      ] }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("h4", { children: "Company" }),
        /* @__PURE__ */ jsx(Link, { to: "/about", children: "About us" }),
        /* @__PURE__ */ jsx(Link, { to: "/contact", children: "Contact us" }),
        /* @__PURE__ */ jsx(Link, { to: "/privacy-policy", children: "Privacy policy" }),
        site.gaId && /* @__PURE__ */ jsx("button", { type: "button", className: "link-btn foot-btn", onClick: () => window.dispatchEvent(new Event("lapzo:open-consent")), children: "Cookie settings" }),
        /* @__PURE__ */ jsx("span", { children: site.legalName }),
        /* @__PURE__ */ jsx("span", { children: "Nehru Place, New Delhi" })
      ] })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "footer-mark", "aria-hidden": "true", children: "LAPZO" }),
    /* @__PURE__ */ jsxs("div", { className: "container footer-bottom", children: [
      /* @__PURE__ */ jsxs("span", { children: [
        "© ",
        (/* @__PURE__ */ new Date()).getFullYear(),
        " ",
        site.legalName,
        " All rights reserved."
      ] }),
      /* @__PURE__ */ jsx("span", { children: "Secure online payments by Razorpay" })
    ] })
  ] });
}
function ShopLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const t = setTimeout(() => pageView(pathname, document.title), 600);
    return () => clearTimeout(t);
  }, [pathname]);
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx(Backdrop3D, {}),
    /* @__PURE__ */ jsx(Navbar, {}),
    /* @__PURE__ */ jsx("main", { className: "main", children: /* @__PURE__ */ jsx("div", { className: "page", children: /* @__PURE__ */ jsx(Outlet, {}) }, pathname) }),
    /* @__PURE__ */ jsx(Footer, {}),
    /* @__PURE__ */ jsx(CookieConsent, {})
  ] });
}
const inr = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2 }).format(Number(n) || 0);
const dateTime = (d) => d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";
const STATUS_LABEL = {
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  needs_review: "Needs review",
  pending: "Pending",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded"
};
const SPEC_ORDER = [
  "Part number",
  "Condition",
  "Processor",
  "RAM",
  "Storage",
  "Display",
  "Size",
  "Resolution",
  "Refresh rate",
  "Graphics",
  "Panel type",
  "Interface",
  "Touch",
  "Design",
  "Ports",
  "Wireless",
  "Audio",
  "Weight",
  "Note"
];
const orderSpecs = (specs = {}) => Object.entries(specs).sort(([a], [b]) => {
  const ia = SPEC_ORDER.indexOf(a);
  const ib = SPEC_ORDER.indexOf(b);
  if (ia === -1 && ib === -1) return a.localeCompare(b);
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
});
const Spinner = () => /* @__PURE__ */ jsx("div", { className: "spinner", role: "status", "aria-label": "Loading" });
const PageLoader = () => /* @__PURE__ */ jsx("div", { className: "center-pad", children: /* @__PURE__ */ jsx(Spinner, {}) });
const ErrorBox = ({ children }) => children ? /* @__PURE__ */ jsx("div", { className: "alert alert-error", role: "alert", children }) : null;
const Notice = ({ children }) => children ? /* @__PURE__ */ jsx("div", { className: "alert alert-info", children }) : null;
const Badge = ({ value }) => /* @__PURE__ */ jsx("span", { className: `badge badge-${value}`, children: STATUS_LABEL[value] || value });
const Empty = ({ title, text: text2, to, cta }) => /* @__PURE__ */ jsxs("div", { className: "empty", children: [
  /* @__PURE__ */ jsx("h3", { children: title }),
  text2 && /* @__PURE__ */ jsx("p", { children: text2 }),
  to && /* @__PURE__ */ jsx(Link, { className: "btn", to, children: cta })
] });
const Field = ({ label, children, hint }) => /* @__PURE__ */ jsxs("label", { className: "field", children: [
  /* @__PURE__ */ jsx("span", { children: label }),
  children,
  hint && /* @__PURE__ */ jsx("small", { children: hint })
] });
function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  if (!user) return /* @__PURE__ */ jsx(Navigate, { to: `/login?next=${encodeURIComponent(loc.pathname)}`, replace: true });
  return children;
}
function ProductCard({ p }) {
  var _a;
  const shown = Number(p.fromPrice ?? p.price);
  const priced = shown > 0;
  const multi = p.variantCount > 1;
  const inStock = p.anyInStock ?? p.inStock;
  const range = multi && p.toPrice != null && p.fromPrice != null && p.toPrice !== p.fromPrice;
  return /* @__PURE__ */ jsxs(Link, { to: `/product/${p.slug}`, className: "card product-card", children: [
    /* @__PURE__ */ jsxs("div", { className: "card-img", children: [
      /* @__PURE__ */ jsx("img", { src: p.image || "/placeholder.svg", alt: p.title, loading: "lazy" }),
      priced && !inStock && /* @__PURE__ */ jsx("span", { className: "tag tag-out", children: "Out of stock" }),
      inStock && ((_a = p.category) == null ? void 0 : _a.slug) === "laptops" && /* @__PURE__ */ jsx("span", { className: "tag tag-refurb", children: "Refurbished" })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "card-body", children: [
      p.category && /* @__PURE__ */ jsx("span", { className: "muted small", children: p.category.name }),
      /* @__PURE__ */ jsx("h3", { children: p.title }),
      p.brand && /* @__PURE__ */ jsx("span", { className: "muted small", children: p.brand }),
      /* @__PURE__ */ jsx("strong", { className: "price", children: priced ? `${range ? "From " : ""}${inr(shown)}` : "Price on request" }),
      multi && /* @__PURE__ */ jsxs("span", { className: "muted small", children: [
        p.variantCount,
        " options"
      ] })
    ] })
  ] });
}
const Fallback = () => /* @__PURE__ */ jsx("div", { className: "hero-fallback", children: /* @__PURE__ */ jsxs("svg", { viewBox: "0 0 400 300", fill: "none", stroke: "#f28c1b", strokeWidth: "2", strokeLinejoin: "round", children: [
  /* @__PURE__ */ jsx("circle", { cx: "200", cy: "150", r: "130", opacity: ".35" }),
  /* @__PURE__ */ jsx("circle", { cx: "200", cy: "150", r: "100", opacity: ".2" }),
  /* @__PURE__ */ jsx("rect", { x: "110", y: "80", width: "180", height: "115", rx: "6" }),
  /* @__PURE__ */ jsx("path", { d: "M85 215h230l-16 16H101z" }),
  /* @__PURE__ */ jsx("text", { x: "200", y: "146", textAnchor: "middle", fill: "#fdf3e6", stroke: "none", fontFamily: "Georgia, serif", fontSize: "22", letterSpacing: "5", children: "LAPZO" })
] }) });
function Hero3D() {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let api2;
    let cancelled = false;
    if (!supportsWebGL()) {
      setFailed(true);
      return void 0;
    }
    import("./assets/laptopScene-D1iuNJ-D.js").then((m) => {
      var _a;
      if (cancelled || !ref.current) return;
      try {
        api2 = m.mountLaptop(ref.current, {
          reducedMotion: !!((_a = window.matchMedia) == null ? void 0 : _a.call(window, "(prefers-reduced-motion: reduce)").matches),
          onFail: () => setFailed(true)
        });
      } catch (e) {
        console.warn("3D view disabled:", e.message);
        setFailed(true);
      }
    }).catch((e) => {
      console.warn("3D view could not load:", e.message);
      setFailed(true);
    });
    return () => {
      cancelled = true;
      api2 == null ? void 0 : api2.dispose();
    };
  }, []);
  return /* @__PURE__ */ jsx("div", { className: "hero-3d", ref, "aria-hidden": "true", children: failed && /* @__PURE__ */ jsx(Fallback, {}) });
}
function Reveal({ as: Tag = "div", delay = 0, className = "", style, children, ...rest }) {
  const ref = useRef(null);
  const [phase, setPhase] = useState("visible");
  useEffect(() => {
    var _a;
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window) || ((_a = window.matchMedia) == null ? void 0 : _a.call(window, "(prefers-reduced-motion: reduce)").matches)) return void 0;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return void 0;
    setPhase("hidden");
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setPhase("shown");
        io.disconnect();
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const cls = phase === "visible" ? "" : phase === "hidden" ? "reveal" : "reveal in";
  return /* @__PURE__ */ jsx(Tag, { ref, className: `${cls} ${className}`.trim(), style: { "--d": `${delay}ms`, ...style }, ...rest, children });
}
const abs = (site, p) => /^https?:\/\//.test(p) ? p : `${site.url}${p.startsWith("/") ? "" : "/"}${p}`;
function truncate(text2, max = 155) {
  const t = String(text2 || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 60))}…`;
}
const organizationJsonLd = (site) => {
  var _a;
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${site.url}/#organization`,
    name: site.name,
    legalName: site.legalName,
    url: site.url,
    logo: abs(site, "/logo.png"),
    address: {
      "@type": "PostalAddress",
      streetAddress: site.streetAddress || "Nehru Place",
      addressLocality: "New Delhi",
      addressRegion: "Delhi",
      addressCountry: "IN",
      ...site.postalCode ? { postalCode: site.postalCode } : {}
    },
    ...site.email ? { email: site.email } : {},
    ...site.phone ? { telephone: site.phone } : {},
    ...((_a = site.social) == null ? void 0 : _a.length) ? { sameAs: site.social } : {}
  };
};
const websiteJsonLd = (site) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${site.url}/#website`,
  url: site.url,
  name: site.name,
  publisher: { "@id": `${site.url}/#organization` },
  inLanguage: "en-IN",
  potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${site.url}/catalogue?q={search_term_string}` }, "query-input": "required name=search_term_string" }
});
const breadcrumbJsonLd = (site, crumbs2) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs2.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: abs(site, c.path) }))
});
const HeadCtx = createContext(null);
const HeadProvider = ({ collector = null, children }) => /* @__PURE__ */ jsx(HeadCtx.Provider, { value: collector, children });
const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const text = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
function serializeHead(tags) {
  return tags.map((t) => {
    if (t.tag === "title") return `<title data-seo>${text(t.text)}</title>`;
    if (t.tag === "script") return `<script type="application/ld+json" data-seo>${json(t.json)}<\/script>`;
    return `<${t.tag}${Object.entries(t.attrs).map(([k, v]) => ` ${k}="${attr(v)}"`).join("")} data-seo>`;
  }).join("\n");
}
function applyHead(tags) {
  document.head.querySelectorAll("[data-seo]").forEach((n) => n.remove());
  for (const t of tags) {
    if (t.tag === "title") {
      document.title = t.text;
      continue;
    }
    const el = document.createElement(t.tag);
    if (t.tag === "script") {
      el.type = "application/ld+json";
      el.textContent = JSON.stringify(t.json);
    } else Object.entries(t.attrs).forEach(([k, v]) => el.setAttribute(k, v));
    el.setAttribute("data-seo", "");
    document.head.appendChild(el);
  }
}
function buildTags({ title, description, path, image, imageAlt, type = "website", noindex = false, jsonLd = [], crumbs: crumbs2, price }, site) {
  const desc = truncate(description, 160);
  const url = path ? abs(site, path) : null;
  const img = image ? abs(site, image) : abs(site, "/og-default.png");
  const isDefaultImg = !image;
  const alt = imageAlt || title;
  const robots = !site.indexable ? "noindex,nofollow" : noindex ? "noindex,follow" : "index,follow,max-image-preview:large";
  const meta = (k, name, content) => ({ tag: "meta", attrs: { [k]: name, content } });
  const tags = [
    { tag: "title", text: title },
    meta("name", "description", desc),
    meta("name", "robots", robots),
    ...url ? [{ tag: "link", attrs: { rel: "canonical", href: url } }] : [],
    meta("property", "og:site_name", site.name),
    meta("property", "og:locale", "en_IN"),
    meta("property", "og:type", type.replace(/^og:/, "")),
    meta("property", "og:title", title),
    meta("property", "og:description", desc),
    ...url ? [meta("property", "og:url", url)] : [],
    meta("property", "og:image", img),
    meta("property", "og:image:alt", alt),
    ...isDefaultImg ? [meta("property", "og:image:width", "1200"), meta("property", "og:image:height", "630")] : [],
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "twitter:title", title),
    meta("name", "twitter:description", desc),
    meta("name", "twitter:image", img),
    meta("name", "twitter:image:alt", alt),
    ...price ? [
      meta("property", "product:price:amount", Number(price.amount).toFixed(2)),
      meta("property", "product:price:currency", "INR"),
      meta("property", "product:availability", price.inStock ? "in stock" : "out of stock")
    ] : []
  ];
  const blocks = [...Array.isArray(jsonLd) ? jsonLd : [jsonLd], ...crumbs2 ? [breadcrumbJsonLd(site, crumbs2)] : []].filter(Boolean);
  blocks.forEach((b) => tags.push({ tag: "script", json: b }));
  return tags;
}
function Seo(props) {
  const site = useSite();
  const collector = useContext(HeadCtx);
  const tags = buildTags(props, site);
  if (collector) collector.splice(0, collector.length, ...tags);
  const key = JSON.stringify(tags);
  useEffect(() => {
    applyHead(tags);
  }, [key]);
  return null;
}
function useTilt(max = 7) {
  const ref = useRef(null);
  useEffect(() => {
    var _a;
    const el = ref.current;
    if (!el || ((_a = window.matchMedia) == null ? void 0 : _a.call(window, "(hover: none), (prefers-reduced-motion: reduce)").matches)) return void 0;
    let raf = 0;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--ry", `${((px - 0.5) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${((0.5 - py) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
        el.classList.add("tilting");
      });
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      el.classList.remove("tilting");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [max]);
  return ref;
}
function CategoryTile({ c }) {
  const ref = useTilt(6);
  return /* @__PURE__ */ jsxs(Link, { ref, to: `/category/${c.slug}`, className: "cat-tile", children: [
    /* @__PURE__ */ jsx("strong", { children: c.name }),
    /* @__PURE__ */ jsxs("span", { children: [
      c.productCount,
      " ",
      c.productCount === 1 ? "product" : "products",
      " →"
    ] })
  ] });
}
function Home() {
  var _a, _b, _c;
  const site = useSite();
  const cats = useFetch("/categories");
  const latest = useFetch("/products?category=laptops&limit=8&sort=newest");
  const brands = useFetch("/brands");
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx(
      Seo,
      {
        title: "Lapzo India | Laptops, Laptop Motherboards & Screens in Nehru Place, New Delhi",
        description: "Buy refurbished laptops, laptop motherboards and replacement laptop screens online from Lapzo India, Nehru Place, New Delhi. Secure payment with Razorpay.",
        path: "/",
        jsonLd: [organizationJsonLd(site), websiteJsonLd(site)]
      }
    ),
    /* @__PURE__ */ jsxs("section", { className: "hero", children: [
      /* @__PURE__ */ jsxs("div", { className: "container hero-inner", children: [
        /* @__PURE__ */ jsxs("div", { className: "hero-copy", children: [
          /* @__PURE__ */ jsx("span", { className: "eyebrow", children: "Nehru Place · New Delhi" }),
          /* @__PURE__ */ jsxs("h1", { children: [
            "Laptops, motherboards ",
            /* @__PURE__ */ jsx("em", { children: "& screens." })
          ] }),
          /* @__PURE__ */ jsx("p", { className: "lead", children: "Browse the range, pay securely online, and get it delivered." }),
          /* @__PURE__ */ jsxs("div", { className: "hero-cta", children: [
            /* @__PURE__ */ jsx(Link, { className: "btn btn-lg", to: "/catalogue", children: "Shop the catalogue" }),
            /* @__PURE__ */ jsx(Link, { className: "btn btn-ghost btn-lg", to: "/about", children: "About us" })
          ] })
        ] }),
        /* @__PURE__ */ jsx(Hero3D, {})
      ] }),
      /* @__PURE__ */ jsx("div", { className: "scroll-cue", "aria-hidden": "true", children: /* @__PURE__ */ jsx("span", {}) })
    ] }),
    ((_a = brands.data) == null ? void 0 : _a.brands.length) > 0 && /* @__PURE__ */ jsx("section", { className: "brand-strip", "aria-label": "Brands", children: /* @__PURE__ */ jsx("div", { className: "container", children: brands.data.brands.map((b, i) => /* @__PURE__ */ jsxs(Fragment$1, { children: [
      i > 0 && /* @__PURE__ */ jsx("i", { className: "dot" }),
      /* @__PURE__ */ jsx(Link, { className: "brand", to: `/catalogue?brand=${encodeURIComponent(b)}`, children: b })
    ] }, b)) }) }),
    /* @__PURE__ */ jsxs("section", { className: "container section", children: [
      /* @__PURE__ */ jsx(Reveal, { className: "section-head", children: /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("span", { className: "eyebrow", children: "Collections" }),
        /* @__PURE__ */ jsx("h2", { children: "Shop by category" })
      ] }) }),
      cats.loading ? /* @__PURE__ */ jsx(Spinner, {}) : /* @__PURE__ */ jsx(Reveal, { className: "cat-grid", delay: 120, children: (_b = cats.data) == null ? void 0 : _b.categories.map((c) => /* @__PURE__ */ jsx(CategoryTile, { c }, c.id)) })
    ] }),
    /* @__PURE__ */ jsxs("section", { className: "container section", children: [
      /* @__PURE__ */ jsxs(Reveal, { className: "section-head", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("span", { className: "eyebrow", children: "Featured" }),
          /* @__PURE__ */ jsx("h2", { children: "Refurbished laptops" })
        ] }),
        /* @__PURE__ */ jsx(Link, { to: "/category/laptops", className: "link", children: "View all laptops →" })
      ] }),
      latest.loading ? /* @__PURE__ */ jsx(Spinner, {}) : /* @__PURE__ */ jsx("div", { className: "grid", children: (_c = latest.data) == null ? void 0 : _c.products.map((p, i) => /* @__PURE__ */ jsx(ProductCard, { p, index: i }, p.id)) })
    ] }),
    /* @__PURE__ */ jsx("section", { className: "perks", children: /* @__PURE__ */ jsxs(Reveal, { className: "container perks-grid", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Secure payments" }),
        /* @__PURE__ */ jsx("span", { children: "Pay online through Razorpay: UPI, cards and net banking." })
      ] }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Order tracking" }),
        /* @__PURE__ */ jsxs("span", { children: [
          "Follow your order status from your ",
          /* @__PURE__ */ jsx(Link, { className: "link", to: "/account/orders", children: "account" }),
          "."
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Visit or contact us" }),
        /* @__PURE__ */ jsxs("span", { children: [
          "Based in Nehru Place, New Delhi. ",
          /* @__PURE__ */ jsx(Link, { className: "link", to: "/contact", children: "Send us a message" }),
          "."
        ] })
      ] })
    ] }) })
  ] });
}
function Breadcrumbs({ crumbs: crumbs2 }) {
  return /* @__PURE__ */ jsx("nav", { className: "breadcrumbs", "aria-label": "Breadcrumb", children: /* @__PURE__ */ jsx("ol", { children: crumbs2.map((c, i) => /* @__PURE__ */ jsx("li", { children: i < crumbs2.length - 1 ? /* @__PURE__ */ jsx(Link, { to: c.path, children: c.name }) : /* @__PURE__ */ jsx("span", { "aria-current": "page", children: c.name }) }, c.path)) }) });
}
const crumbs$2 = [{ name: "Home", path: "/" }, { name: "About us", path: "/about" }];
function About() {
  var _a;
  const cats = useFetch("/categories");
  return /* @__PURE__ */ jsxs("div", { className: "container section narrow", children: [
    /* @__PURE__ */ jsx(
      Seo,
      {
        title: "About Lapzo India | SPS Laptop Parts Pvt. Ltd., Nehru Place, New Delhi",
        description: "Lapzo India is run by SPS Laptop Parts Pvt. Ltd. from Nehru Place, New Delhi. We sell laptops, laptop motherboards and laptop screens with secure online payment.",
        path: "/about",
        crumbs: crumbs$2
      }
    ),
    /* @__PURE__ */ jsx(Breadcrumbs, { crumbs: crumbs$2 }),
    /* @__PURE__ */ jsx("span", { className: "eyebrow", children: "About us" }),
    /* @__PURE__ */ jsx("h1", { children: "Lapzo India" }),
    /* @__PURE__ */ jsx("p", { className: "lead-dark", children: "Lapzo India is operated by SPS Laptop Parts Pvt. Ltd. from Nehru Place, New Delhi. We sell laptops, laptop motherboards and laptop screens to customers across India." }),
    /* @__PURE__ */ jsx("h2", { children: "What we sell" }),
    /* @__PURE__ */ jsxs("ul", { className: "plain-list", children: [
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/category/laptops", children: "Laptops" }) }),
        " for work, study and everyday use."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/category/motherboards", children: "Laptop motherboards" }) }),
        " matched to specific models."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/category/screens", children: "Laptop screens" }) }),
        " with the right size and connector for your machine."
      ] })
    ] }),
    /* @__PURE__ */ jsx("h2", { children: "How ordering works" }),
    /* @__PURE__ */ jsx("p", { children: "Create an account, add products to your cart and pay online with Razorpay. We do not offer Cash on Delivery. After payment you can follow your order status from your account." }),
    /* @__PURE__ */ jsx("h2", { children: "Visit or contact" }),
    /* @__PURE__ */ jsxs("p", { children: [
      "SPS Laptop Parts Pvt. Ltd., Nehru Place, New Delhi. Questions about a product or an order? ",
      /* @__PURE__ */ jsx(Link, { className: "link", to: "/contact", children: "Contact us" }),
      "."
    ] }),
    /* @__PURE__ */ jsxs("p", { children: [
      "Read how we handle your information in our ",
      /* @__PURE__ */ jsx(Link, { className: "link", to: "/privacy-policy", children: "Privacy Policy" }),
      "."
    ] }),
    /* @__PURE__ */ jsx(Link, { className: "btn", to: "/catalogue", children: "Browse the catalogue" }),
    ((_a = cats.data) == null ? void 0 : _a.categories.length) > 0 && /* @__PURE__ */ jsxs("p", { className: "muted small", style: { marginTop: "1.5rem" }, children: [
      "Popular: ",
      cats.data.categories.map((c, i) => /* @__PURE__ */ jsxs("span", { children: [
        i > 0 && " · ",
        /* @__PURE__ */ jsx(Link, { className: "link", to: `/category/${c.slug}`, children: c.name })
      ] }, c.id))
    ] })
  ] });
}
const COPY = {
  all: {
    h1: "Shop the Catalogue",
    title: "Laptops, Laptop Motherboards & Screens | Catalogue | Lapzo India",
    desc: "Browse the full Lapzo India catalogue: refurbished laptops, laptop motherboards and replacement laptop screens. Search by brand and price, and pay securely online.",
    intro: "Browse every laptop, motherboard and screen we sell. Use the filters to narrow by category, brand or price."
  },
  laptops: {
    h1: "Refurbished Laptops",
    title: "Refurbished Laptops: Dell, HP & Lenovo | Lapzo India",
    desc: "Shop refurbished business laptops from Dell, HP and Lenovo at Lapzo India, Nehru Place, New Delhi. Compare specifications and pay securely online.",
    intro: "Refurbished business laptops from Dell, HP and Lenovo, each listed with its processor, memory, storage and ports so you can compare with confidence."
  },
  screens: {
    h1: "Laptop Screens",
    title: "Laptop Replacement Screens & Panels | Lapzo India",
    desc: "Replacement laptop screens and panels with their size, resolution and connector listed. Match the part number on your old screen and order online from Lapzo India.",
    intro: "Replacement laptop screens listed by size, resolution and connector. Always match the panel part number printed on the back of your current screen."
  },
  motherboards: {
    h1: "Laptop Motherboards",
    title: "Laptop Motherboards | Lapzo India",
    desc: "Laptop motherboards matched to specific laptop models from Lapzo India, Nehru Place, New Delhi. Check the model number and order securely online.",
    intro: "Laptop motherboards matched to specific laptop models. Check your laptop’s exact model number before ordering."
  }
};
COPY["memory-storage"] = {
  h1: "Laptop RAM & SSD",
  title: "Laptop RAM and SSD Upgrades | Lapzo India",
  desc: "Laptop memory (RAM) modules and SSD storage upgrades from Lapzo India, Nehru Place, New Delhi. Check the memory type your laptop supports before ordering.",
  intro: "Laptop RAM modules and solid state drives to speed up or upgrade your laptop. Check which memory type (DDR3 or DDR4) your laptop supports before ordering."
};
const FILTER_KEYS = ["q", "brand", "minPrice", "maxPrice", "inStock", "sort"];
function Pager({ page, pages, go }) {
  const nums = [.../* @__PURE__ */ new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return /* @__PURE__ */ jsxs("nav", { className: "pager", "aria-label": "Pages", children: [
    /* @__PURE__ */ jsx("button", { className: "btn btn-ghost btn-sm", disabled: page <= 1, onClick: () => go(page - 1), children: "← Previous" }),
    /* @__PURE__ */ jsx("span", { className: "pager-nums", children: nums.map((n, i) => /* @__PURE__ */ jsxs("span", { children: [
      i > 0 && n - nums[i - 1] > 1 && /* @__PURE__ */ jsx("span", { className: "pager-gap", children: "…" }),
      /* @__PURE__ */ jsx("button", { type: "button", className: n === page ? "on" : "", "aria-current": n === page ? "page" : void 0, "aria-label": `Page ${n}`, onClick: () => go(n), children: n })
    ] }, n)) }),
    /* @__PURE__ */ jsx("button", { className: "btn btn-ghost btn-sm", disabled: page >= pages, onClick: () => go(page + 1), children: "Next →" })
  ] });
}
function Catalogue() {
  var _a, _b, _c, _d;
  const { slug } = useParams();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const apiParams = new URLSearchParams(sp);
  if (slug) apiParams.set("category", slug);
  const qs = apiParams.toString();
  const { data, loading, error } = useFetch(`/products?${qs}`);
  const cats = useFetch("/categories");
  const brands = useFetch("/brands");
  const [q, setQ] = useState(sp.get("q") || "");
  const [min, setMin] = useState(sp.get("minPrice") || "");
  const [max, setMax] = useState(sp.get("maxPrice") || "");
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => {
    setQ(sp.get("q") || "");
    setMin(sp.get("minPrice") || "");
    setMax(sp.get("maxPrice") || "");
  }, [sp.toString()]);
  const set = (updates) => {
    const n = new URLSearchParams(sp);
    Object.entries(updates).forEach(([k, v]) => v ? n.set(k, v) : n.delete(k));
    if (!("page" in updates)) n.delete("page");
    setSp(n);
  };
  const applyForm = (e) => {
    e.preventDefault();
    set({ q: q.trim(), minPrice: min, maxPrice: max });
    setShowFilters(false);
  };
  const active2 = slug || sp.get("category");
  const activeBrand = sp.get("brand");
  const page = Number(sp.get("page") || 1);
  const category = (_a = cats.data) == null ? void 0 : _a.categories.find((c) => c.slug === active2);
  const copy = COPY[active2] || (active2 ? { h1: (category == null ? void 0 : category.name) || "Products", title: `${(category == null ? void 0 : category.name) || "Products"} | Lapzo India`, desc: `Browse ${((category == null ? void 0 : category.name) || "products").toLowerCase()} from Lapzo India, Nehru Place, New Delhi. Pay securely online.`, intro: "" } : COPY.all);
  const base = slug ? `/category/${slug}` : "/catalogue";
  const filtered = FILTER_KEYS.some((k) => sp.get(k));
  const crumbs2 = [{ name: "Home", path: "/" }, { name: "Catalogue", path: "/catalogue" }, ...slug ? [{ name: copy.h1, path: base }] : []];
  const empty = !!data && data.total === 0;
  return /* @__PURE__ */ jsxs("div", { className: "container section", children: [
    /* @__PURE__ */ jsx(
      Seo,
      {
        title: page > 1 && !filtered ? `${copy.title} (Page ${page})` : copy.title,
        description: copy.desc,
        path: page > 1 && !filtered ? `${base}?page=${page}` : base,
        crumbs: crumbs2,
        noindex: filtered || !!slug && empty
      }
    ),
    /* @__PURE__ */ jsx(Breadcrumbs, { crumbs: crumbs2 }),
    /* @__PURE__ */ jsxs("div", { className: "section-head", children: [
      /* @__PURE__ */ jsx("h1", { children: copy.h1 }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-ghost filter-toggle", onClick: () => setShowFilters(!showFilters), children: "Filters" })
    ] }),
    copy.intro && /* @__PURE__ */ jsx("p", { className: "cat-intro", children: copy.intro }),
    /* @__PURE__ */ jsxs("div", { className: "catalogue", children: [
      /* @__PURE__ */ jsx("aside", { className: `filters ${showFilters ? "open" : ""}`, children: /* @__PURE__ */ jsxs("form", { onSubmit: applyForm, children: [
        /* @__PURE__ */ jsxs("label", { className: "field", children: [
          /* @__PURE__ */ jsx("span", { children: "Search" }),
          /* @__PURE__ */ jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Name, brand or model" })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "field", children: [
          /* @__PURE__ */ jsx("span", { children: "Category" }),
          /* @__PURE__ */ jsxs("div", { className: "chips", children: [
            /* @__PURE__ */ jsx(Link, { className: !active2 ? "chip on" : "chip", to: "/catalogue", children: "All" }),
            (_b = cats.data) == null ? void 0 : _b.categories.map((c) => /* @__PURE__ */ jsx(Link, { className: active2 === c.slug ? "chip on" : "chip", to: `/category/${c.slug}`, children: c.name }, c.id))
          ] })
        ] }),
        ((_c = brands.data) == null ? void 0 : _c.brands.length) > 1 && /* @__PURE__ */ jsxs("div", { className: "field", children: [
          /* @__PURE__ */ jsx("span", { children: "Brand" }),
          /* @__PURE__ */ jsxs("div", { className: "chips", children: [
            /* @__PURE__ */ jsx("button", { type: "button", className: !activeBrand ? "chip on" : "chip", onClick: () => set({ brand: "" }), children: "All" }),
            brands.data.brands.map((b) => /* @__PURE__ */ jsx("button", { type: "button", className: activeBrand === b ? "chip on" : "chip", onClick: () => set({ brand: b }), children: b }, b))
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "field", children: [
          /* @__PURE__ */ jsx("span", { children: "Price (₹)" }),
          /* @__PURE__ */ jsxs("div", { className: "row2", children: [
            /* @__PURE__ */ jsx("input", { type: "number", min: "0", inputMode: "numeric", placeholder: "Min", value: min, onChange: (e) => setMin(e.target.value), "aria-label": "Minimum price" }),
            /* @__PURE__ */ jsx("input", { type: "number", min: "0", inputMode: "numeric", placeholder: "Max", value: max, onChange: (e) => setMax(e.target.value), "aria-label": "Maximum price" })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("label", { className: "check", children: [
          /* @__PURE__ */ jsx("input", { type: "checkbox", checked: sp.get("inStock") === "true", onChange: (e) => set({ inStock: e.target.checked ? "true" : "" }) }),
          " In stock only"
        ] }),
        /* @__PURE__ */ jsxs("label", { className: "field", children: [
          /* @__PURE__ */ jsx("span", { children: "Sort by" }),
          /* @__PURE__ */ jsxs("select", { value: sp.get("sort") || "newest", onChange: (e) => set({ sort: e.target.value }), children: [
            /* @__PURE__ */ jsx("option", { value: "newest", children: "Newest" }),
            /* @__PURE__ */ jsx("option", { value: "price_asc", children: "Price: low to high" }),
            /* @__PURE__ */ jsx("option", { value: "price_desc", children: "Price: high to low" })
          ] })
        ] }),
        /* @__PURE__ */ jsx("button", { className: "btn btn-block", children: "Apply" }),
        sp.toString() && /* @__PURE__ */ jsx("button", { type: "button", className: "link-btn", onClick: () => slug ? nav(base) : setSp({}), children: "Clear all filters" })
      ] }) }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx(ErrorBox, { children: error && "Could not load products. Please adjust your filters or try again." }),
        loading ? /* @__PURE__ */ jsx("div", { className: "center-pad", children: /* @__PURE__ */ jsx(Spinner, {}) }) : data && /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsxs("p", { className: "muted small", children: [
            data.total,
            " ",
            data.total === 1 ? "product" : "products"
          ] }),
          data.products.length === 0 ? /* @__PURE__ */ jsx(Empty, { title: "No products found", text: slug ? "This category has no products yet. Please check back soon." : "Try a different search or clear the filters.", to: "/catalogue", cta: "View all products" }) : /* @__PURE__ */ jsx("div", { className: "grid", children: data.products.map((p, i) => /* @__PURE__ */ jsx(ProductCard, { p, index: i }, p.id)) }),
          data.pages > 1 && /* @__PURE__ */ jsx(Pager, { page, pages: data.pages, go: (n) => set({ page: String(n) }) })
        ] }),
        /* @__PURE__ */ jsxs("nav", { className: "more-links", "aria-label": "Explore more", children: [
          /* @__PURE__ */ jsx("h2", { children: "Explore more" }),
          /* @__PURE__ */ jsxs("ul", { children: [
            (_d = cats.data) == null ? void 0 : _d.categories.filter((c) => c.slug !== active2).map((c) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: `/category/${c.slug}`, children: c.name }) }, c.id)),
            active2 && /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/catalogue", children: "All products" }) }),
            /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/about", children: "About Lapzo India" }) }),
            /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/contact", children: "Ask us a question" }) })
          ] })
        ] })
      ] })
    ] })
  ] });
}
const WIDTHS = [400, 800, 1200];
const isUpload = (s) => /^\/uploads\/[^?]+\.(jpe?g|png)$/i.test(s || "");
function ResponsiveImage({ src, alt = "", width = 800, height = 600, sizes = "100vw", eager = false, priority = false, ...rest }) {
  const img = /* @__PURE__ */ jsx(
    "img",
    {
      src: src || "/placeholder.svg",
      alt,
      width,
      height,
      loading: eager ? "eager" : "lazy",
      decoding: "async",
      ...priority ? { fetchpriority: "high" } : {},
      ...rest
    }
  );
  if (!isUpload(src)) return img;
  const base = src.replace(/\.[^.]+$/, "");
  return /* @__PURE__ */ jsxs("picture", { children: [
    /* @__PURE__ */ jsx("source", { type: "image/webp", sizes, srcSet: WIDTHS.map((w) => `${base}-${w}.webp ${w}w`).join(", ") }),
    img
  ] });
}
const Chevron = ({ dir }) => /* @__PURE__ */ jsx("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ jsx("path", { d: dir === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7" }) });
function ImageCarousel({ images = [], alt = "" }) {
  const list = images.length ? images : ["/placeholder.svg"];
  const [i, setI] = useState(0);
  const start = useRef(null);
  const tilt = useTilt(3.5);
  const go = (n) => setI((n + list.length) % list.length);
  const onTouchStart = (e) => {
    start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e) => {
    if (!start.current) return;
    const dx = e.changedTouches[0].clientX - start.current.x;
    const dy = e.changedTouches[0].clientY - start.current.y;
    start.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? i + 1 : i - 1);
  };
  const onKey = (e) => {
    if (e.key === "ArrowLeft") go(i - 1);
    if (e.key === "ArrowRight") go(i + 1);
  };
  return /* @__PURE__ */ jsxs("div", { className: "carousel", tabIndex: 0, onKeyDown: onKey, "aria-roledescription": "carousel", children: [
    /* @__PURE__ */ jsxs("div", { className: "carousel-stage", ref: tilt, onTouchStart, onTouchEnd, children: [
      /* @__PURE__ */ jsx("div", { className: "carousel-track", style: { transform: `translateX(-${i * 100}%)` }, children: list.map((src, n) => /* @__PURE__ */ jsx(ResponsiveImage, { src, alt: `${alt} - image ${n + 1}`, width: 1200, height: 900, sizes: "(max-width: 900px) 100vw, 55vw", eager: n === 0, priority: n === 0, draggable: "false" }, src + n)) }),
      list.length > 1 && /* @__PURE__ */ jsxs(Fragment, { children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "carousel-btn left", onClick: () => go(i - 1), "aria-label": "Previous image", children: /* @__PURE__ */ jsx(Chevron, { dir: "left" }) }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "carousel-btn right", onClick: () => go(i + 1), "aria-label": "Next image", children: /* @__PURE__ */ jsx(Chevron, { dir: "right" }) }),
        /* @__PURE__ */ jsxs("span", { className: "carousel-count", children: [
          i + 1,
          " / ",
          list.length
        ] })
      ] })
    ] }),
    list.length > 1 && /* @__PURE__ */ jsx("div", { className: "thumbs", children: list.map((src, n) => /* @__PURE__ */ jsx("button", { type: "button", className: n === i ? "active" : "", onClick: () => setI(n), "aria-label": `Show image ${n + 1}`, children: /* @__PURE__ */ jsx(ResponsiveImage, { src, alt: "", width: 78, height: 60, sizes: "80px" }) }, src + n)) })
  ] });
}
const OPTS = [["cpu", "Processor"], ["ram", "RAM"], ["storage", "Storage"]];
const optValue = (v, key) => {
  var _a;
  return ((_a = v.options) == null ? void 0 : _a[key]) ?? (key === "cpu" ? "Standard" : "Not specified");
};
const size = (s) => {
  const m = String(s).match(/([\d.]+)\s*(TB|GB)/i);
  return m ? parseFloat(m[1]) * (m[2].toUpperCase() === "TB" ? 1e3 : 1) : 0;
};
const cpuRank = (s) => {
  const m = String(s).match(/(Core i|Ryzen )(\d)/);
  return m ? [m[1] === "Core i" ? 0 : 1, Number(m[2])] : [2, 0];
};
const compare = (key) => (a, b) => {
  if (key === "cpu") {
    const x = cpuRank(a);
    const y = cpuRank(b);
    return x[0] - y[0] || x[1] - y[1];
  }
  return size(a) - size(b);
};
function ProductDetails() {
  var _a, _b, _c;
  const { slug } = useParams();
  const { data, loading, error } = useFetch(`/products/${slug}`);
  const { add } = useCart();
  const nav = useNavigate();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [selId, setSelId] = useState(null);
  useEffect(() => {
    setSelId(null);
    setQty(1);
  }, [slug]);
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  if (error) return /* @__PURE__ */ jsx("div", { className: "container section", children: /* @__PURE__ */ jsx(Empty, { title: "Product not found", text: "It may have been removed.", to: "/catalogue", cta: "Back to catalogue" }) });
  const base = data.product;
  const variants = ((_a = data.family) == null ? void 0 : _a.variants) || [];
  const chosen = variants.find((v) => v.id === (selId ?? base.id));
  const p = chosen ? { ...base, ...chosen } : base;
  const priced = Number(p.price) > 0;
  const max = Math.min(10, p.stock);
  const specs = orderSpecs(p.specs);
  const images = ((_b = p.images) == null ? void 0 : _b.length) ? p.images : ((_c = variants.find((v) => {
    var _a2;
    return (_a2 = v.images) == null ? void 0 : _a2.length;
  })) == null ? void 0 : _c.images) || [];
  const groups = variants.length ? OPTS.map(([key, label]) => ({ key, label, values: [...new Set(variants.map((v) => optValue(v, key)))].sort(compare(key)) })).filter((g) => g.values.length > 1) : [];
  const pick = (key, value) => {
    const want = { ...Object.fromEntries(OPTS.map(([k]) => [k, optValue(p, k)])), [key]: value };
    const score = (v) => OPTS.reduce((n, [k]) => n + (optValue(v, k) === want[k] ? 1 : 0), 0);
    const best = variants.filter((v) => optValue(v, key) === value).sort((a, b) => score(b) - score(a) || (Number(b.price) > 0) - (Number(a.price) > 0) || b.inStock - a.inStock || a.price - b.price)[0];
    if (!best) return;
    setSelId(best.id);
    setQty(1);
    setAdded(false);
    try {
      window.history.replaceState(window.history.state, "", `/product/${best.slug}`);
    } catch {
    }
  };
  const soldOut = (key, value) => {
    const exact = variants.find((v) => OPTS.every(([k]) => k === key ? optValue(v, k) === value : optValue(v, k) === optValue(p, k)));
    return !!exact && Number(exact.price) > 0 && !exact.inStock;
  };
  const addToCart = () => {
    add(p, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2e3);
  };
  const buyNow = () => {
    add(p, qty);
    nav("/checkout");
  };
  return /* @__PURE__ */ jsxs("div", { className: "container section", children: [
    /* @__PURE__ */ jsxs("p", { className: "crumbs", children: [
      /* @__PURE__ */ jsx(Link, { to: "/catalogue", children: "Catalogue" }),
      p.category && /* @__PURE__ */ jsxs(Fragment, { children: [
        " / ",
        /* @__PURE__ */ jsx(Link, { to: `/catalogue?category=${p.category.slug}`, children: p.category.name })
      ] })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "pd", children: [
      /* @__PURE__ */ jsx(ImageCarousel, { images, alt: p.title }, p.id),
      /* @__PURE__ */ jsxs("div", { className: "pd-info", children: [
        /* @__PURE__ */ jsx("h1", { children: data.family ? data.family.title : p.title }),
        (p.brand || p.model) && /* @__PURE__ */ jsx("p", { className: "muted", children: [p.brand, p.model].filter(Boolean).join(" · ") }),
        groups.map((g) => /* @__PURE__ */ jsxs("div", { style: { margin: "1rem 0" }, children: [
          /* @__PURE__ */ jsx("div", { className: "small", style: { fontWeight: 700, marginBottom: ".4rem" }, children: g.label }),
          /* @__PURE__ */ jsx("div", { className: "chips", role: "radiogroup", "aria-label": g.label, children: g.values.map((val) => {
            const on = optValue(p, g.key) === val;
            const out = soldOut(g.key, val);
            return /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                role: "radio",
                "aria-checked": on,
                className: `chip${on ? " on" : ""}`,
                style: out ? { opacity: 0.6 } : void 0,
                onClick: () => pick(g.key, val),
                children: [
                  val,
                  out ? " · out of stock" : ""
                ]
              },
              val
            );
          }) })
        ] }, g.key)),
        /* @__PURE__ */ jsx("div", { className: "pd-price", children: priced ? /* @__PURE__ */ jsxs(Fragment, { children: [
          inr(p.price),
          /* @__PURE__ */ jsx("small", { children: "Inclusive of GST" })
        ] }) : "Price on request" }),
        priced ? /* @__PURE__ */ jsx("p", { className: p.inStock ? "stock in" : "stock out", children: p.inStock ? p.stock <= 3 ? `Only ${p.stock} left` : "In stock" : "Out of stock" }) : /* @__PURE__ */ jsx("p", { className: "muted", children: "This item is not priced online yet. Please contact us for the price and availability." }),
        priced && p.inStock && /* @__PURE__ */ jsxs("div", { className: "buy", children: [
          /* @__PURE__ */ jsxs("div", { className: "qty", "aria-label": "Quantity", children: [
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setQty(Math.max(1, qty - 1)), "aria-label": "Decrease", children: "−" }),
            /* @__PURE__ */ jsx("span", { children: qty }),
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setQty(Math.min(max, qty + 1)), "aria-label": "Increase", children: "+" })
          ] }),
          /* @__PURE__ */ jsx("button", { className: "btn btn-accent btn-lg", onClick: addToCart, children: added ? "Added ✓" : "Add to cart" }),
          /* @__PURE__ */ jsx("button", { className: "btn btn-lg", onClick: buyNow, children: "Buy now" })
        ] }),
        /* @__PURE__ */ jsx("p", { className: "muted small", children: "Online payment only (UPI, cards, net banking). Cash on Delivery is not available." }),
        p.description && /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsx("h2", { children: "Description" }),
          /* @__PURE__ */ jsx("p", { className: "prewrap", children: p.description })
        ] }),
        specs.length > 0 && /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsx("h2", { children: "Specifications" }),
          /* @__PURE__ */ jsx("table", { className: "specs", children: /* @__PURE__ */ jsx("tbody", { children: specs.map(([k, v]) => /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("th", { children: k }),
            /* @__PURE__ */ jsx("td", { children: v })
          ] }, k)) }) })
        ] })
      ] })
    ] })
  ] });
}
function OrderSummary({ items, subtotal, shipping }) {
  return /* @__PURE__ */ jsxs("div", { className: "summary", children: [
    /* @__PURE__ */ jsx("h3", { children: "Order summary" }),
    items.map((i) => /* @__PURE__ */ jsxs("div", { className: "sum-line", children: [
      /* @__PURE__ */ jsxs("span", { children: [
        i.title,
        i.variantLabel ? ` (${i.variantLabel})` : "",
        " × ",
        i.qty
      ] }),
      /* @__PURE__ */ jsx("span", { children: inr(i.price * i.qty) })
    ] }, i.key)),
    /* @__PURE__ */ jsx("hr", {}),
    /* @__PURE__ */ jsxs("div", { className: "sum-line", children: [
      /* @__PURE__ */ jsx("span", { children: "Subtotal" }),
      /* @__PURE__ */ jsx("span", { children: inr(subtotal) })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "sum-line", children: [
      /* @__PURE__ */ jsx("span", { children: "Shipping" }),
      /* @__PURE__ */ jsx("span", { children: shipping === 0 ? "Free" : inr(shipping) })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "sum-line total", children: [
      /* @__PURE__ */ jsx("span", { children: "Total" }),
      /* @__PURE__ */ jsx("span", { children: inr(subtotal + shipping) })
    ] }),
    /* @__PURE__ */ jsx("small", { className: "muted", children: "Prices include GST." })
  ] });
}
function Cart() {
  var _a;
  const { items, ready, setQty, remove, subtotal, refresh, hasUnavailable } = useCart();
  const cfg = useFetch("/config");
  const nav = useNavigate();
  useEffect(() => {
    refresh();
  }, [refresh]);
  const shipping = ((_a = cfg.data) == null ? void 0 : _a.shippingInr) ?? 0;
  if (!ready) return /* @__PURE__ */ jsx(PageLoader, {});
  if (!items.length) return /* @__PURE__ */ jsxs("div", { className: "container section", children: [
    /* @__PURE__ */ jsx(Seo, { title: "Your cart | Lapzo India", description: "Review the items in your Lapzo India cart.", noindex: true }),
    /* @__PURE__ */ jsx(Empty, { title: "Your cart is empty", text: "Add a few products to get started.", to: "/catalogue", cta: "Browse catalogue" })
  ] });
  return /* @__PURE__ */ jsxs("div", { className: "container section", children: [
    /* @__PURE__ */ jsx(Seo, { title: "Your cart | Lapzo India", description: "Review the items in your Lapzo India cart.", noindex: true }),
    /* @__PURE__ */ jsx("h1", { children: "Your cart" }),
    /* @__PURE__ */ jsxs("div", { className: "cart-layout", children: [
      /* @__PURE__ */ jsx("div", { className: "cart-items", children: items.map((i) => /* @__PURE__ */ jsxs("div", { className: "cart-row", children: [
        /* @__PURE__ */ jsx(Link, { to: `/product/${i.slug}`, children: /* @__PURE__ */ jsx("img", { src: i.image || "/placeholder.svg", alt: "" }) }),
        /* @__PURE__ */ jsxs("div", { className: "cart-info", children: [
          /* @__PURE__ */ jsx(Link, { to: `/product/${i.slug}`, children: /* @__PURE__ */ jsx("strong", { children: i.title }) }),
          i.variantLabel && /* @__PURE__ */ jsx("span", { className: "variant-tag", children: i.variantLabel }),
          /* @__PURE__ */ jsx("span", { children: inr(i.price) }),
          i.stock === 0 && /* @__PURE__ */ jsx("span", { className: "stock out", children: "Out of stock, remove to continue" })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "qty", children: [
          /* @__PURE__ */ jsx("button", { onClick: () => setQty(i.key, i.qty - 1), disabled: i.qty <= 1 || i.stock === 0, "aria-label": "Decrease", children: "−" }),
          /* @__PURE__ */ jsx("span", { children: i.qty }),
          /* @__PURE__ */ jsx("button", { onClick: () => setQty(i.key, i.qty + 1), disabled: i.qty >= Math.min(10, i.stock), "aria-label": "Increase", children: "+" })
        ] }),
        /* @__PURE__ */ jsx("strong", { className: "line-total", children: inr(i.price * i.qty) }),
        /* @__PURE__ */ jsx("button", { className: "link-btn danger", onClick: () => {
          removeFromCart(i);
          remove(i.key);
        }, children: "Remove" })
      ] }, i.key)) }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx(OrderSummary, { items, subtotal, shipping }),
        /* @__PURE__ */ jsx("button", { className: "btn btn-accent btn-lg btn-block", disabled: hasUnavailable, onClick: () => nav("/checkout"), children: "Proceed to checkout" })
      ] })
    ] })
  ] });
}
function loadScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the payment gateway. Check your connection and try again."));
    document.body.appendChild(s);
  });
}
async function payForOrder({ payload, user, onVerified, onDismiss, onError }) {
  await loadScript();
  const rzp = new window.Razorpay({
    key: payload.keyId,
    amount: payload.amount,
    currency: payload.currency,
    order_id: payload.razorpayOrderId,
    name: "Lapzo India",
    description: `Order LZ-${String(payload.orderId).padStart(5, "0")}`,
    prefill: { name: user == null ? void 0 : user.name, email: user == null ? void 0 : user.email, contact: user == null ? void 0 : user.phone },
    theme: { color: "#f28c1b" },
    modal: { ondismiss: onDismiss },
    handler: async (resp) => {
      try {
        const { order } = await api.post("/payments/verify", {
          razorpay_order_id: resp.razorpay_order_id,
          razorpay_payment_id: resp.razorpay_payment_id,
          razorpay_signature: resp.razorpay_signature
        });
        onVerified(order);
      } catch (e) {
        onError(`${e.message}. If money was deducted, it will be confirmed automatically within a few minutes; check My Orders.`);
      }
    }
  });
  rzp.on("payment.failed", (r) => {
    var _a;
    return onError(((_a = r == null ? void 0 : r.error) == null ? void 0 : _a.description) || "Payment failed. You can try again.");
  });
  rzp.open();
}
function Checkout() {
  var _a;
  const { user } = useAuth();
  const { items, ready, subtotal, clear, refresh, hasUnavailable } = useCart();
  const cfg = useFetch("/config");
  const nav = useNavigate();
  const [f, setF] = useState({ name: (user == null ? void 0 : user.name) || "", email: (user == null ? void 0 : user.email) || "", phone: (user == null ? void 0 : user.phone) || "", line1: "", line2: "", city: "", state: "", pincode: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const key = useRef(crypto.randomUUID());
  const sig = JSON.stringify([items.map((i) => [i.key, i.qty]), f]);
  const lastSig = useRef(sig);
  if (lastSig.current !== sig) {
    lastSig.current = sig;
    key.current = crypto.randomUUID();
  }
  useEffect(() => {
    refresh();
  }, [refresh]);
  const began = useRef(false);
  useEffect(() => {
    if (ready && items.length && !began.current) {
      began.current = true;
      beginCheckout(items, subtotal);
    }
  }, [ready, items, subtotal]);
  const shipping = ((_a = cfg.data) == null ? void 0 : _a.shippingInr) ?? 0;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (!ready) return /* @__PURE__ */ jsx(PageLoader, {});
  if (!items.length) {
    return /* @__PURE__ */ jsxs("div", { className: "container section", children: [
      /* @__PURE__ */ jsx(Seo, { title: "Checkout | Lapzo India", description: "Secure checkout for your Lapzo India order.", noindex: true }),
      /* @__PURE__ */ jsxs("p", { children: [
        "Your cart is empty. ",
        /* @__PURE__ */ jsx(Link, { className: "link", to: "/catalogue", children: "Browse the catalogue" })
      ] })
    ] });
  }
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = await api.post("/orders/checkout", {
        idempotencyKey: key.current,
        items: items.map((i) => ({ productId: i.productId, ...i.variantId ? { variantId: i.variantId } : {}, quantity: i.qty })),
        customer: { name: f.name, email: f.email, phone: f.phone },
        address: { line1: f.line1, line2: f.line2, city: f.city, state: f.state, pincode: f.pincode }
      });
      await payForOrder({
        payload,
        user: { name: f.name, email: f.email, phone: f.phone },
        onVerified: (order) => {
          clear();
          nav(`/account/orders/${order.id}?paid=1`);
        },
        onDismiss: () => {
          setBusy(false);
          setNotice("Payment window closed. Your items are held for 30 minutes. Press Pay to try again, or finish later from My Orders.");
        },
        onError: (msg) => {
          setBusy(false);
          setError(msg);
        }
      });
    } catch (err) {
      setBusy(false);
      setError(errorMessage(err));
      if (err.status === 409) refresh();
    }
  };
  return /* @__PURE__ */ jsxs("div", { className: "container section", children: [
    /* @__PURE__ */ jsx(Seo, { title: "Checkout | Lapzo India", description: "Secure checkout for your Lapzo India order.", noindex: true }),
    /* @__PURE__ */ jsx("h1", { children: "Checkout" }),
    /* @__PURE__ */ jsxs("form", { className: "checkout-layout", onSubmit: submit, children: [
      /* @__PURE__ */ jsxs("div", { className: "form-card", children: [
        /* @__PURE__ */ jsx("h3", { children: "Contact details" }),
        /* @__PURE__ */ jsxs("div", { className: "form-grid", children: [
          /* @__PURE__ */ jsx(Field, { label: "Full name", children: /* @__PURE__ */ jsx("input", { required: true, minLength: 2, value: f.name, onChange: set("name"), autoComplete: "name" }) }),
          /* @__PURE__ */ jsx(Field, { label: "Phone", children: /* @__PURE__ */ jsx("input", { required: true, type: "tel", value: f.phone, onChange: set("phone"), autoComplete: "tel", inputMode: "tel" }) }),
          /* @__PURE__ */ jsx(Field, { label: "Email", children: /* @__PURE__ */ jsx("input", { required: true, type: "email", value: f.email, onChange: set("email"), autoComplete: "email" }) })
        ] }),
        /* @__PURE__ */ jsx("h3", { children: "Delivery address" }),
        /* @__PURE__ */ jsxs("div", { className: "form-grid", children: [
          /* @__PURE__ */ jsx(Field, { label: "Address line 1", children: /* @__PURE__ */ jsx("input", { required: true, minLength: 3, value: f.line1, onChange: set("line1"), autoComplete: "address-line1" }) }),
          /* @__PURE__ */ jsx(Field, { label: "Address line 2 (optional)", children: /* @__PURE__ */ jsx("input", { value: f.line2, onChange: set("line2"), autoComplete: "address-line2" }) }),
          /* @__PURE__ */ jsx(Field, { label: "City", children: /* @__PURE__ */ jsx("input", { required: true, value: f.city, onChange: set("city"), autoComplete: "address-level2" }) }),
          /* @__PURE__ */ jsx(Field, { label: "State", children: /* @__PURE__ */ jsx("input", { required: true, value: f.state, onChange: set("state"), autoComplete: "address-level1" }) }),
          /* @__PURE__ */ jsx(Field, { label: "PIN code", children: /* @__PURE__ */ jsx("input", { required: true, pattern: "[1-9][0-9]{5}", title: "6-digit PIN code", inputMode: "numeric", maxLength: 6, value: f.pincode, onChange: set("pincode"), autoComplete: "postal-code" }) })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx(OrderSummary, { items, subtotal, shipping }),
        /* @__PURE__ */ jsx(ErrorBox, { children: error }),
        /* @__PURE__ */ jsx(Notice, { children: notice }),
        /* @__PURE__ */ jsx("button", { className: "btn btn-accent btn-lg btn-block", disabled: busy || hasUnavailable, children: busy ? "Processing…" : "Pay securely with Razorpay" }),
        /* @__PURE__ */ jsx("p", { className: "muted small center", children: "Online payment only. Cash on Delivery is not available. Card details are entered on Razorpay and never touch our servers." })
      ] })
    ] })
  ] });
}
const safeNext$1 = (n) => n && n.startsWith("/") && !n.startsWith("//") ? n : "/account/orders";
function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(f.email, f.password);
      nav(safeNext$1(sp.get("next")), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return /* @__PURE__ */ jsxs("div", { className: "container section auth", children: [
    /* @__PURE__ */ jsx(Seo, { title: "Log in | Lapzo India", description: "Log in to your Lapzo India account to view orders and check out faster.", noindex: true }),
    /* @__PURE__ */ jsxs("form", { className: "form-card", onSubmit: submit, children: [
      /* @__PURE__ */ jsx("h1", { children: "Log in" }),
      /* @__PURE__ */ jsx(ErrorBox, { children: error }),
      /* @__PURE__ */ jsx(Field, { label: "Email", children: /* @__PURE__ */ jsx("input", { type: "email", required: true, autoComplete: "email", value: f.email, onChange: (e) => setF({ ...f, email: e.target.value }) }) }),
      /* @__PURE__ */ jsx(Field, { label: "Password", children: /* @__PURE__ */ jsx("input", { type: "password", required: true, autoComplete: "current-password", value: f.password, onChange: (e) => setF({ ...f, password: e.target.value }) }) }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-block", disabled: busy, children: busy ? "Logging in…" : "Log in" }),
      /* @__PURE__ */ jsxs("p", { className: "muted small center", children: [
        "New here? ",
        /* @__PURE__ */ jsx(Link, { className: "link", to: `/register${sp.get("next") ? `?next=${encodeURIComponent(sp.get("next"))}` : ""}`, children: "Create an account" })
      ] })
    ] })
  ] });
}
const safeNext = (n) => n && n.startsWith("/") && !n.startsWith("//") ? n : "/account/orders";
function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await register(f);
      nav(safeNext(sp.get("next")), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return /* @__PURE__ */ jsxs("div", { className: "container section auth", children: [
    /* @__PURE__ */ jsx(Seo, { title: "Create account | Lapzo India", description: "Create a Lapzo India account to order laptops, motherboards and screens and track your orders.", noindex: true }),
    /* @__PURE__ */ jsxs("form", { className: "form-card", onSubmit: submit, children: [
      /* @__PURE__ */ jsx("h1", { children: "Create account" }),
      /* @__PURE__ */ jsx(ErrorBox, { children: error }),
      /* @__PURE__ */ jsx(Field, { label: "Full name", children: /* @__PURE__ */ jsx("input", { required: true, minLength: 2, autoComplete: "name", value: f.name, onChange: set("name") }) }),
      /* @__PURE__ */ jsx(Field, { label: "Email", children: /* @__PURE__ */ jsx("input", { type: "email", required: true, autoComplete: "email", value: f.email, onChange: set("email") }) }),
      /* @__PURE__ */ jsx(Field, { label: "Phone", children: /* @__PURE__ */ jsx("input", { type: "tel", required: true, autoComplete: "tel", value: f.phone, onChange: set("phone") }) }),
      /* @__PURE__ */ jsx(Field, { label: "Password", hint: "At least 8 characters", children: /* @__PURE__ */ jsx("input", { type: "password", required: true, minLength: 8, autoComplete: "new-password", value: f.password, onChange: set("password") }) }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-block", disabled: busy, children: busy ? "Creating…" : "Create account" }),
      /* @__PURE__ */ jsxs("p", { className: "muted small center", children: [
        "Already registered? ",
        /* @__PURE__ */ jsx(Link, { className: "link", to: "/login", children: "Log in" })
      ] })
    ] })
  ] });
}
function PayNow({ order, onDone }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      const payload = await api.get(`/orders/${order.id}/pay`);
      await payForOrder({ payload, user, onVerified: () => onDone(), onDismiss: () => setBusy(false), onError: (m) => {
        setBusy(false);
        setError(m);
      } });
    } catch (e) {
      setBusy(false);
      setError(errorMessage(e));
      onDone();
    }
  };
  return /* @__PURE__ */ jsxs("div", { children: [
    /* @__PURE__ */ jsx(ErrorBox, { children: error }),
    /* @__PURE__ */ jsx("button", { className: "btn btn-accent", onClick: pay, disabled: busy, children: busy ? "Opening…" : "Pay now" }),
    /* @__PURE__ */ jsx("small", { className: "muted", children: " Unpaid orders are released after 30 minutes." })
  ] });
}
const Items = ({ items }) => /* @__PURE__ */ jsx("div", { className: "order-items", children: items.map((i, n) => /* @__PURE__ */ jsxs("div", { className: "order-item", children: [
  /* @__PURE__ */ jsx("img", { src: i.image || "/placeholder.svg", alt: "" }),
  /* @__PURE__ */ jsxs("span", { children: [
    i.title,
    i.variant && /* @__PURE__ */ jsxs("small", { className: "muted", children: [
      " · ",
      i.variant
    ] }),
    " × ",
    i.quantity
  ] }),
  /* @__PURE__ */ jsx("span", { children: inr(i.price * i.quantity) })
] }, n)) });
function OrderList() {
  const { data, loading, error, reload } = useFetch("/orders/mine");
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  return /* @__PURE__ */ jsxs("div", { className: "container section narrow", children: [
    /* @__PURE__ */ jsx(Seo, { title: "My orders | Lapzo India", description: "View and track your Lapzo India orders.", noindex: true }),
    /* @__PURE__ */ jsx("h1", { children: "My orders" }),
    /* @__PURE__ */ jsx(ErrorBox, { children: error && "Could not load your orders." }),
    (data == null ? void 0 : data.orders.length) === 0 && /* @__PURE__ */ jsx(Empty, { title: "No orders yet", text: "Your orders will appear here.", to: "/catalogue", cta: "Start shopping" }),
    data == null ? void 0 : data.orders.map((o) => /* @__PURE__ */ jsxs("div", { className: "order-card", children: [
      /* @__PURE__ */ jsxs("div", { className: "order-head", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx(Link, { className: "link", to: `/account/orders/${o.id}`, children: /* @__PURE__ */ jsx("strong", { children: o.orderNo }) }),
          /* @__PURE__ */ jsx("div", { className: "muted small", children: dateTime(o.createdAt) })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "badges", children: [
          /* @__PURE__ */ jsx(Badge, { value: o.status }),
          /* @__PURE__ */ jsx(Badge, { value: o.paymentStatus })
        ] })
      ] }),
      /* @__PURE__ */ jsx(Items, { items: o.items }),
      /* @__PURE__ */ jsxs("div", { className: "order-foot", children: [
        /* @__PURE__ */ jsxs("strong", { children: [
          "Total ",
          inr(o.total)
        ] }),
        o.razorpayOrderId && /* @__PURE__ */ jsx(PayNow, { order: o, onDone: reload })
      ] })
    ] }, o.id))
  ] });
}
function OrderDetail() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { data, loading, error, reload } = useFetch(`/orders/${id}`);
  const fresh = data == null ? void 0 : data.order;
  useEffect(() => {
    if (fresh && sp.get("paid")) purchase(fresh);
  }, [fresh == null ? void 0 : fresh.id, fresh == null ? void 0 : fresh.paymentStatus]);
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  if (error) return /* @__PURE__ */ jsx("div", { className: "container section", children: /* @__PURE__ */ jsx(Empty, { title: "Order not found", to: "/account/orders", cta: "My orders" }) });
  const o = data.order;
  return /* @__PURE__ */ jsxs("div", { className: "container section narrow", children: [
    /* @__PURE__ */ jsx(Seo, { title: `Order ${o.orderNo} | Lapzo India`, description: "Your Lapzo India order details.", noindex: true }),
    sp.get("paid") && o.paymentStatus === "paid" && /* @__PURE__ */ jsx(Notice, { children: "Thank you! Your payment was received and your order is confirmed." }),
    /* @__PURE__ */ jsxs("h1", { children: [
      "Order ",
      o.orderNo
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "badges", children: [
      /* @__PURE__ */ jsx(Badge, { value: o.status }),
      /* @__PURE__ */ jsx(Badge, { value: o.paymentStatus })
    ] }),
    /* @__PURE__ */ jsxs("p", { className: "muted", children: [
      "Placed ",
      dateTime(o.createdAt),
      o.paidAt && ` · Paid ${dateTime(o.paidAt)}`
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "order-card", children: [
      /* @__PURE__ */ jsx(Items, { items: o.items }),
      /* @__PURE__ */ jsxs("div", { className: "sum-line", children: [
        /* @__PURE__ */ jsx("span", { children: "Subtotal" }),
        /* @__PURE__ */ jsx("span", { children: inr(o.subtotal) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "sum-line", children: [
        /* @__PURE__ */ jsx("span", { children: "Shipping" }),
        /* @__PURE__ */ jsx("span", { children: o.shipping === 0 ? "Free" : inr(o.shipping) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "sum-line total", children: [
        /* @__PURE__ */ jsx("span", { children: "Total" }),
        /* @__PURE__ */ jsx("span", { children: inr(o.total) })
      ] })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "order-card", children: [
      /* @__PURE__ */ jsx("h3", { children: "Delivery address" }),
      /* @__PURE__ */ jsxs("p", { children: [
        o.customer.name,
        " · ",
        o.customer.phone,
        /* @__PURE__ */ jsx("br", {}),
        o.address.line1,
        o.address.line2 && `, ${o.address.line2}`,
        /* @__PURE__ */ jsx("br", {}),
        o.address.city,
        ", ",
        o.address.state,
        " ",
        o.address.pincode
      ] })
    ] }),
    o.razorpayOrderId && /* @__PURE__ */ jsx(PayNow, { order: o, onDone: reload }),
    /* @__PURE__ */ jsx("p", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/account/orders", children: "← All orders" }) })
  ] });
}
function NotFound() {
  var _a;
  const cats = useFetch("/categories");
  const nav = useNavigate();
  const [q, setQ] = useState("");
  return /* @__PURE__ */ jsxs("div", { className: "container section narrow notfound", children: [
    /* @__PURE__ */ jsx(Seo, { title: "Page not found | Lapzo India", description: "The page you are looking for does not exist or has moved. Browse laptops, laptop motherboards and screens from Lapzo India.", noindex: true }),
    /* @__PURE__ */ jsx("span", { className: "eyebrow", children: "Error 404" }),
    /* @__PURE__ */ jsx("h1", { children: "Page not found" }),
    /* @__PURE__ */ jsx("p", { className: "lead-dark", children: "The page you are looking for does not exist or may have moved. Try one of these instead:" }),
    /* @__PURE__ */ jsxs("form", { className: "nf-search", role: "search", onSubmit: (e) => {
      e.preventDefault();
      nav(`/catalogue?q=${encodeURIComponent(q.trim())}`);
    }, children: [
      /* @__PURE__ */ jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search for a laptop, motherboard or screen", "aria-label": "Search products" }),
      /* @__PURE__ */ jsx("button", { className: "btn", children: "Search" })
    ] }),
    /* @__PURE__ */ jsxs("ul", { className: "nf-links", children: [
      /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/", children: "Home" }) }),
      /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/catalogue", children: "All products" }) }),
      (_a = cats.data) == null ? void 0 : _a.categories.map((c) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: `/category/${c.slug}`, children: c.name }) }, c.id)),
      /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/about", children: "About us" }) }),
      /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/contact", children: "Contact us" }) })
    ] })
  ] });
}
const crumbs$1 = [{ name: "Home", path: "/" }, { name: "Contact us", path: "/contact" }];
const blank$1 = { name: "", email: "", phone: "", subject: "", message: "", consent: false, website: "" };
function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = "Please enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = "Please enter a valid email address.";
  if (f.phone.trim() && !/^[0-9+\-\s]{10,15}$/.test(f.phone.trim())) e.phone = "Enter a valid phone number or leave it empty.";
  if (f.subject.trim().length < 3) e.subject = "Please add a short subject.";
  if (f.message.trim().length < 10) e.message = "Please write at least 10 characters.";
  if (!f.consent) e.consent = "Please accept the Privacy Policy to continue.";
  return e;
}
function Contact() {
  const site = useSite();
  const [f, setF] = useState(blank$1);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle");
  const [serverError, setServerError] = useState("");
  const token = useRef("");
  const formRef = useRef(null);
  const [sp] = useSearchParams();
  const slug = /^[a-z0-9-]+$/.test(sp.get("product") || "") ? sp.get("product") : null;
  const asked = useFetch(slug ? `/products/${slug}` : null);
  useEffect(() => {
    var _a, _b;
    const title = (_b = (_a = asked.data) == null ? void 0 : _a.product) == null ? void 0 : _b.title;
    if (title) setF((cur) => cur.subject ? cur : { ...cur, subject: `Enquiry about ${title}`.slice(0, 120) });
  }, [asked.data]);
  const loadToken = () => api.get("/contact/token").then((d) => {
    token.current = d.token;
  }).catch(() => {
  });
  useEffect(() => {
    loadToken();
  }, []);
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: void 0 });
  };
  const submit = async (e) => {
    var _a, _b;
    e.preventDefault();
    if (status === "sending") return;
    const errs = validate(f);
    setErrors(errs);
    if (Object.keys(errs).length) {
      (_b = (_a = formRef.current) == null ? void 0 : _a.querySelector('[aria-invalid="true"]')) == null ? void 0 : _b.focus();
      return;
    }
    setStatus("sending");
    setServerError("");
    try {
      await api.post("/contact", { ...f, name: f.name.trim(), subject: f.subject.trim(), message: f.message.trim(), token: token.current });
      setStatus("sent");
      setF(blank$1);
      leadSent();
    } catch (err) {
      setStatus("error");
      setServerError(errorMessage(err));
    }
    loadToken();
  };
  const field = (k, label, props = {}) => /* @__PURE__ */ jsxs("div", { className: "field", children: [
    /* @__PURE__ */ jsx("label", { htmlFor: `c-${k}`, children: /* @__PURE__ */ jsx("span", { children: label }) }),
    /* @__PURE__ */ jsx("input", { id: `c-${k}`, value: f[k], onChange: set(k), "aria-invalid": errors[k] ? "true" : "false", "aria-describedby": errors[k] ? `c-${k}-err` : void 0, ...props }),
    errors[k] && /* @__PURE__ */ jsx("small", { id: `c-${k}-err`, className: "field-error", role: "alert", children: errors[k] })
  ] });
  return /* @__PURE__ */ jsxs("div", { className: "container section", children: [
    /* @__PURE__ */ jsx(
      Seo,
      {
        title: "Contact Lapzo India | Nehru Place, New Delhi",
        description: "Contact Lapzo India (SPS Laptop Parts Pvt. Ltd.), Nehru Place, New Delhi, with questions about laptops, motherboards, screens or your order.",
        path: "/contact",
        crumbs: crumbs$1
      }
    ),
    /* @__PURE__ */ jsx(Breadcrumbs, { crumbs: crumbs$1 }),
    /* @__PURE__ */ jsx("span", { className: "eyebrow", children: "Get in touch" }),
    /* @__PURE__ */ jsx("h1", { children: "Contact us" }),
    /* @__PURE__ */ jsx("p", { className: "lead-dark", children: "Questions about a product, compatibility or an order? Send us a message and we will reply by email." }),
    /* @__PURE__ */ jsxs("div", { className: "contact-layout", children: [
      /* @__PURE__ */ jsx("div", { className: "form-card", children: status === "sent" ? /* @__PURE__ */ jsxs("div", { role: "status", "aria-live": "polite", children: [
        /* @__PURE__ */ jsx("h2", { className: "sent-title", children: "Thank you, your message has been sent." }),
        /* @__PURE__ */ jsx("p", { children: "We have received it and will reply to the email address you gave us." }),
        /* @__PURE__ */ jsx("button", { className: "btn btn-ghost", onClick: () => setStatus("idle"), children: "Send another message" })
      ] }) : /* @__PURE__ */ jsxs("form", { ref: formRef, onSubmit: submit, noValidate: true, "aria-describedby": "contact-status", children: [
        /* @__PURE__ */ jsx("div", { id: "contact-status", "aria-live": "polite", children: status === "error" && /* @__PURE__ */ jsx("div", { className: "alert alert-error", role: "alert", children: serverError }) }),
        /* @__PURE__ */ jsxs("div", { className: "form-grid", children: [
          field("name", "Your name", { autoComplete: "name", required: true, maxLength: 80 }),
          field("email", "Email", { type: "email", autoComplete: "email", required: true, maxLength: 120 }),
          field("phone", "Phone (optional)", { type: "tel", autoComplete: "tel", inputMode: "tel" }),
          field("subject", "Subject", { required: true, maxLength: 120 })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "field", children: [
          /* @__PURE__ */ jsx("label", { htmlFor: "c-message", children: /* @__PURE__ */ jsx("span", { children: "Message" }) }),
          /* @__PURE__ */ jsx("textarea", { id: "c-message", rows: "6", required: true, maxLength: 4e3, value: f.message, onChange: set("message"), "aria-invalid": errors.message ? "true" : "false", "aria-describedby": errors.message ? "c-message-err" : void 0 }),
          errors.message && /* @__PURE__ */ jsx("small", { id: "c-message-err", className: "field-error", role: "alert", children: errors.message })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "hp", "aria-hidden": "true", children: [
          " ",
          /* @__PURE__ */ jsxs("label", { children: [
            "Website",
            /* @__PURE__ */ jsx("input", { tabIndex: -1, autoComplete: "off", name: "website", value: f.website, onChange: set("website") })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "check consent-check", children: [
          /* @__PURE__ */ jsx("input", { id: "c-consent", type: "checkbox", checked: f.consent, onChange: set("consent"), "aria-invalid": errors.consent ? "true" : "false" }),
          /* @__PURE__ */ jsxs("label", { htmlFor: "c-consent", children: [
            "I agree that Lapzo India may use these details to reply to me, as described in the ",
            /* @__PURE__ */ jsx(Link, { className: "link", to: "/privacy-policy", children: "Privacy Policy" }),
            "."
          ] })
        ] }),
        errors.consent && /* @__PURE__ */ jsx("small", { className: "field-error", role: "alert", children: errors.consent }),
        /* @__PURE__ */ jsx("button", { className: "btn btn-lg", disabled: status === "sending", children: status === "sending" ? "Sending…" : "Send message" })
      ] }) }),
      /* @__PURE__ */ jsxs("aside", { className: "contact-info", children: [
        /* @__PURE__ */ jsx("h2", { children: "Lapzo India" }),
        /* @__PURE__ */ jsxs("p", { children: [
          site.legalName,
          /* @__PURE__ */ jsx("br", {}),
          site.streetAddress ? /* @__PURE__ */ jsxs(Fragment, { children: [
            site.streetAddress,
            /* @__PURE__ */ jsx("br", {})
          ] }) : null,
          "Nehru Place, New Delhi",
          site.postalCode ? ` ${site.postalCode}` : "",
          /* @__PURE__ */ jsx("br", {}),
          "India"
        ] }),
        site.email && /* @__PURE__ */ jsxs("p", { children: [
          /* @__PURE__ */ jsx("strong", { children: "Email:" }),
          " ",
          /* @__PURE__ */ jsx("a", { className: "link", href: `mailto:${site.email}`, children: site.email })
        ] }),
        site.phone && /* @__PURE__ */ jsxs("p", { children: [
          /* @__PURE__ */ jsx("strong", { children: "Phone:" }),
          " ",
          /* @__PURE__ */ jsx("a", { className: "link", href: `tel:${site.phone.replace(/\s+/g, "")}`, children: site.phone })
        ] }),
        /* @__PURE__ */ jsxs("p", { className: "muted small", children: [
          "Looking for something specific? ",
          /* @__PURE__ */ jsx(Link, { className: "link", to: "/catalogue", children: "Browse the catalogue" }),
          " or read ",
          /* @__PURE__ */ jsx(Link, { className: "link", to: "/about", children: "about us" }),
          "."
        ] })
      ] })
    ] })
  ] });
}
const crumbs = [{ name: "Home", path: "/" }, { name: "Privacy Policy", path: "/privacy-policy" }];
const UPDATED = "1 November 2026";
function Privacy() {
  const site = useSite();
  return /* @__PURE__ */ jsxs("div", { className: "container section narrow policy", children: [
    /* @__PURE__ */ jsx(
      Seo,
      {
        title: "Privacy Policy | Lapzo India",
        description: "How Lapzo India (SPS Laptop Parts Pvt. Ltd.) collects, uses and protects your information: accounts, orders, payments, cookies, analytics and your rights.",
        path: "/privacy-policy",
        crumbs
      }
    ),
    /* @__PURE__ */ jsx(Breadcrumbs, { crumbs }),
    /* @__PURE__ */ jsx("span", { className: "eyebrow", children: "Legal" }),
    /* @__PURE__ */ jsx("h1", { children: "Privacy Policy" }),
    /* @__PURE__ */ jsxs("p", { className: "muted", children: [
      "Last updated: ",
      UPDATED
    ] }),
    /* @__PURE__ */ jsxs("p", { children: [
      "This policy explains how ",
      site.legalName,
      " (“",
      site.name,
      "”, “we”, “us”), based at Nehru Place, New Delhi, India, handles personal information when you visit this website, create an account, place an order or contact us."
    ] }),
    /* @__PURE__ */ jsx("h2", { children: "1. Information we collect" }),
    /* @__PURE__ */ jsxs("ul", { className: "plain-list", children: [
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Account details:" }),
        " your name, email address, phone number and a password. Passwords are stored only in hashed (scrambled) form; we cannot read them."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Order and delivery details:" }),
        " the products you buy, delivery address, contact details for the order, order status and payment status."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Payment information:" }),
        " payments are processed by Razorpay. Your card, UPI or bank details are entered on Razorpay’s secure payment window and are ",
        /* @__PURE__ */ jsx("strong", { children: "never seen or stored by us" }),
        ". We keep only references such as the Razorpay order and payment IDs, the amount and whether the payment succeeded."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Messages you send us:" }),
        " what you write in the contact form (name, email, optional phone, subject and message). To help prevent spam we also keep a one-way scrambled (hashed) form of your connection address, not the address itself."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Technical and cookie data:" }),
        " small files and browser storage needed to run the site (see section 5), and, only if you agree, analytics data (see section 6)."
      ] })
    ] }),
    /* @__PURE__ */ jsx("h2", { children: "2. How we use your information" }),
    /* @__PURE__ */ jsxs("ul", { className: "plain-list", children: [
      /* @__PURE__ */ jsx("li", { children: "To create and manage your account and let you sign in." }),
      /* @__PURE__ */ jsx("li", { children: "To process, deliver and support your orders, confirm payments and keep accounting records." }),
      /* @__PURE__ */ jsx("li", { children: "To reply to your messages and questions." }),
      /* @__PURE__ */ jsx("li", { children: "To keep the website secure, prevent fraud and spam, and fix problems." }),
      /* @__PURE__ */ jsx("li", { children: "With your consent, to understand how the website is used so we can improve it." })
    ] }),
    /* @__PURE__ */ jsx("p", { children: "We do not sell your personal information, and we do not use it for advertising profiles." }),
    /* @__PURE__ */ jsx("h2", { children: "3. Who we share it with" }),
    /* @__PURE__ */ jsx("p", { children: "We share information only with service providers that help us run the shop, and only as needed for that purpose:" }),
    /* @__PURE__ */ jsxs("ul", { className: "plain-list", children: [
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Razorpay" }),
        " for payment processing."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        "Our ",
        /* @__PURE__ */ jsx("strong", { children: "hosting and database" }),
        " providers, which store the website’s data."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        "Our ",
        /* @__PURE__ */ jsx("strong", { children: "email service" }),
        ", which delivers contact-form messages to us."
      ] }),
      /* @__PURE__ */ jsxs("li", { children: [
        /* @__PURE__ */ jsx("strong", { children: "Google Analytics" }),
        ", if you accept analytics cookies."
      ] }),
      /* @__PURE__ */ jsx("li", { children: "Delivery partners, authorities or professional advisers where the law requires or an order needs to be fulfilled." })
    ] }),
    /* @__PURE__ */ jsx("p", { children: "Some of these providers may process data outside India." }),
    /* @__PURE__ */ jsx("h2", { id: "cookies", children: "4. Retention" }),
    /* @__PURE__ */ jsx("p", { children: "We keep account, order and payment records for as long as needed to provide our service and to meet legal, tax and accounting obligations. Contact messages are kept for as long as needed to answer and follow up on your request. You can ask us to delete your account or messages (see section 8), subject to records we are legally required to keep." }),
    /* @__PURE__ */ jsx("h2", { children: "5. Cookies and similar technologies" }),
    /* @__PURE__ */ jsx("p", { children: "The table lists what this website stores in your browser." }),
    /* @__PURE__ */ jsx("div", { className: "table-wrap policy-table", children: /* @__PURE__ */ jsxs("table", { className: "table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { children: "Name" }),
        /* @__PURE__ */ jsx("th", { children: "Purpose" }),
        /* @__PURE__ */ jsx("th", { children: "Type" }),
        /* @__PURE__ */ jsx("th", { children: "Duration" })
      ] }) }),
      /* @__PURE__ */ jsxs("tbody", { children: [
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "lz_token" }),
          /* @__PURE__ */ jsx("td", { children: "Keeps you signed in to your customer account." }),
          /* @__PURE__ */ jsx("td", { children: "Strictly necessary cookie" }),
          /* @__PURE__ */ jsx("td", { children: "Up to 7 days" })
        ] }),
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "lapzo_cart_v1" }),
          /* @__PURE__ */ jsx("td", { children: "Remembers the items in your cart on this device." }),
          /* @__PURE__ */ jsx("td", { children: "Strictly necessary browser storage" }),
          /* @__PURE__ */ jsx("td", { children: "Until you clear it" })
        ] }),
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "lapzo_consent_v1" }),
          /* @__PURE__ */ jsx("td", { children: "Remembers your cookie choice." }),
          /* @__PURE__ */ jsx("td", { children: "Strictly necessary browser storage" }),
          /* @__PURE__ */ jsx("td", { children: "Until you clear it" })
        ] }),
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "lapzo_ga_purchases" }),
          /* @__PURE__ */ jsx("td", { children: "Prevents a purchase being counted twice in analytics (order numbers only)." }),
          /* @__PURE__ */ jsx("td", { children: "Browser storage, only after analytics consent" }),
          /* @__PURE__ */ jsx("td", { children: "Until you clear it" })
        ] }),
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "_ga, _ga_*" }),
          /* @__PURE__ */ jsx("td", { children: "Google Analytics: distinguishes visits and pages viewed." }),
          /* @__PURE__ */ jsx("td", { children: "Analytics cookie, only with your consent" }),
          /* @__PURE__ */ jsx("td", { children: "Up to 2 years" })
        ] })
      ] })
    ] }) }),
    /* @__PURE__ */ jsxs("p", { children: [
      "Strictly necessary items cannot be switched off because the shop would not work without them.",
      site.gaId ? /* @__PURE__ */ jsxs(Fragment, { children: [
        " You can change your analytics choice at any time: ",
        /* @__PURE__ */ jsx("button", { type: "button", className: "link-btn", onClick: () => window.dispatchEvent(new Event("lapzo:open-consent")), children: "open cookie settings" }),
        "."
      ] }) : " Analytics cookies are currently not in use on this website."
    ] }),
    /* @__PURE__ */ jsx("h2", { children: "6. Analytics" }),
    /* @__PURE__ */ jsx("p", { children: site.gaId ? 'If you accept analytics, we use Google Analytics 4 to count page views and shopping activity (for example product views, items added to the cart, reaching checkout and completed purchases) so we can see which pages and products are useful. We send product names, prices and order numbers only. We never send your name, email, phone number, address, password or payment details to analytics, and we do not use advertising features. If you choose "Essential only", Google Analytics is not loaded at all.' : "We do not currently use analytics on this website. If we introduce Google Analytics, it will load only after you give consent, and this policy will be updated." }),
    /* @__PURE__ */ jsx("h2", { children: "7. Security" }),
    /* @__PURE__ */ jsx("p", { children: "We protect your information with measures including encrypted (HTTPS) connections, hashed passwords, restricted staff access and secure payment processing through Razorpay. No online service can be completely risk-free, so please choose a strong, unique password." }),
    /* @__PURE__ */ jsx("h2", { children: "8. Your rights and choices" }),
    /* @__PURE__ */ jsx("p", { children: "Subject to applicable law (including India’s Digital Personal Data Protection Act, 2023, and, for visitors in the EU/UK, the GDPR), you may ask us to:" }),
    /* @__PURE__ */ jsxs("ul", { className: "plain-list", children: [
      /* @__PURE__ */ jsx("li", { children: "tell you what personal information we hold about you and give you a copy;" }),
      /* @__PURE__ */ jsx("li", { children: "correct information that is inaccurate or incomplete;" }),
      /* @__PURE__ */ jsx("li", { children: "delete your information or close your account;" }),
      /* @__PURE__ */ jsx("li", { children: "withdraw a consent you gave (for example analytics cookies) at any time;" }),
      /* @__PURE__ */ jsx("li", { children: "raise a complaint or grievance about how your information is handled." })
    ] }),
    /* @__PURE__ */ jsxs("p", { children: [
      "To make a request, use our ",
      /* @__PURE__ */ jsx(Link, { className: "link", to: "/contact", children: "contact form" }),
      site.email ? /* @__PURE__ */ jsxs(Fragment, { children: [
        " or write to ",
        /* @__PURE__ */ jsx("a", { className: "link", href: `mailto:${site.email}`, children: site.email })
      ] }) : null,
      ". We may need to confirm your identity first."
    ] }),
    /* @__PURE__ */ jsx("h2", { children: "9. Children" }),
    /* @__PURE__ */ jsx("p", { children: "This website is intended for adults. We do not knowingly collect personal information from children under 18 without a parent or guardian’s involvement." }),
    /* @__PURE__ */ jsx("h2", { children: "10. Changes to this policy" }),
    /* @__PURE__ */ jsx("p", { children: "We may update this policy from time to time. The “last updated” date above shows when it last changed, and we will highlight significant changes on the website." }),
    /* @__PURE__ */ jsx("h2", { children: "11. Contact" }),
    /* @__PURE__ */ jsxs("p", { children: [
      site.legalName,
      ", Nehru Place, New Delhi, India. ",
      /* @__PURE__ */ jsx(Link, { className: "link", to: "/contact", children: "Contact us" }),
      "."
    ] })
  ] });
}
function AdminMessages() {
  const { data, loading, error, reload } = useFetch("/admin/messages");
  const [err, setErr] = useState("");
  const toggle = async (m) => {
    try {
      await api.patch(`/admin/messages/${m.id}`, { status: m.status === "new" ? "handled" : "new" });
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  };
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("h1", { children: "Contact messages" }),
    /* @__PURE__ */ jsx(ErrorBox, { children: error ? "Could not load messages." : err }),
    (data == null ? void 0 : data.messages.length) === 0 && /* @__PURE__ */ jsx("p", { className: "muted", children: "No messages yet." }),
    data == null ? void 0 : data.messages.map((m) => /* @__PURE__ */ jsxs("article", { className: `panel msg ${m.status}`, children: [
      /* @__PURE__ */ jsxs("div", { className: "order-head", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("strong", { children: m.subject }),
          /* @__PURE__ */ jsxs("div", { className: "muted small", children: [
            m.name,
            " · ",
            /* @__PURE__ */ jsx("a", { className: "link", href: `mailto:${m.email}`, children: m.email }),
            m.phone ? ` · ${m.phone}` : "",
            " · ",
            dateTime(m.createdAt)
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "badges", children: [
          /* @__PURE__ */ jsx("span", { className: `badge ${m.status === "new" ? "badge-pending" : "badge-cancelled"}`, children: m.status === "new" ? "New" : "Handled" }),
          /* @__PURE__ */ jsx("span", { className: `badge ${m.emailStatus === "sent" ? "badge-paid" : m.emailStatus === "failed" ? "badge-failed" : "badge-pending"}`, title: m.emailError || "", children: m.emailStatus === "sent" ? "Emailed to you" : m.emailStatus === "failed" ? "Email failed" : "Email not set up" })
        ] })
      ] }),
      /* @__PURE__ */ jsx("p", { className: "prewrap", children: m.message }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-ghost btn-sm", onClick: () => toggle(m), children: m.status === "new" ? "Mark handled" : "Mark as new" })
    ] }, m.id))
  ] });
}
const AdminCtx = createContext(null);
function AdminLayout() {
  const [state, setState] = useState({ loading: true, user: null });
  const nav = useNavigate();
  useEffect(() => {
    api.get("/admin/me").then((d) => setState({ loading: false, user: d.user })).catch(() => setState({ loading: false, user: null }));
  }, []);
  if (state.loading) return /* @__PURE__ */ jsx(PageLoader, {});
  if (!state.user) return /* @__PURE__ */ jsx(Navigate, { to: "/admin/login", replace: true });
  const logout = async () => {
    await api.post("/admin/logout").catch(() => {
    });
    nav("/admin/login", { replace: true });
  };
  return /* @__PURE__ */ jsxs(AdminCtx.Provider, { value: state.user, children: [
    /* @__PURE__ */ jsx(Seo, { title: "Admin | Lapzo India", description: "Lapzo India store administration.", noindex: true }),
    /* @__PURE__ */ jsxs("div", { className: "admin", children: [
      /* @__PURE__ */ jsxs("aside", { className: "admin-side", children: [
        /* @__PURE__ */ jsxs("div", { className: "logo", children: [
          "LAPZO",
          /* @__PURE__ */ jsx("span", { children: "." }),
          " ",
          /* @__PURE__ */ jsx("small", { children: "Admin" })
        ] }),
        /* @__PURE__ */ jsxs("nav", { children: [
          /* @__PURE__ */ jsx(NavLink, { to: "/admin", end: true, children: "Dashboard" }),
          /* @__PURE__ */ jsx(NavLink, { to: "/admin/orders", children: "Orders" }),
          /* @__PURE__ */ jsx(NavLink, { to: "/admin/products", children: "Products" }),
          /* @__PURE__ */ jsx(NavLink, { to: "/admin/messages", children: "Messages" }),
          /* @__PURE__ */ jsx(NavLink, { to: "/admin/categories", children: "Categories" }),
          /* @__PURE__ */ jsx(NavLink, { to: "/admin/customers", children: "Customers" })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "admin-user", children: [
          /* @__PURE__ */ jsx(ThemeToggle, { label: true }),
          /* @__PURE__ */ jsx("span", { children: state.user.email }),
          /* @__PURE__ */ jsx("button", { className: "link-btn", onClick: logout, children: "Log out" })
        ] })
      ] }),
      /* @__PURE__ */ jsx("section", { className: "admin-main", children: /* @__PURE__ */ jsx(Outlet, {}) })
    ] })
  ] });
}
function AdminLogin() {
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/admin/login", f);
      nav("/admin", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return /* @__PURE__ */ jsxs("div", { className: "admin-login", children: [
    /* @__PURE__ */ jsx(Seo, { title: "Admin sign in | Lapzo India", description: "Lapzo India store administration.", noindex: true }),
    /* @__PURE__ */ jsxs("form", { className: "form-card", onSubmit: submit, children: [
      /* @__PURE__ */ jsxs("div", { className: "logo dark", children: [
        "LAPZO",
        /* @__PURE__ */ jsx("span", { children: "." })
      ] }),
      /* @__PURE__ */ jsx("h1", { children: "Admin sign in" }),
      /* @__PURE__ */ jsx(ErrorBox, { children: error }),
      /* @__PURE__ */ jsx(Field, { label: "Email", children: /* @__PURE__ */ jsx("input", { type: "email", required: true, autoComplete: "username", value: f.email, onChange: (e) => setF({ ...f, email: e.target.value }) }) }),
      /* @__PURE__ */ jsx(Field, { label: "Password", children: /* @__PURE__ */ jsx("input", { type: "password", required: true, autoComplete: "current-password", value: f.password, onChange: (e) => setF({ ...f, password: e.target.value }) }) }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-block", disabled: busy, children: busy ? "Signing in…" : "Sign in" })
    ] })
  ] });
}
function Dashboard() {
  const { data, loading, error } = useFetch("/admin/stats");
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  if (error) return /* @__PURE__ */ jsx(ErrorBox, { children: "Could not load dashboard." });
  const s = data;
  const cards = [
    ["Revenue (paid)", inr(s.revenue)],
    ["Paid orders", s.paidOrders],
    ["To fulfil", s.toFulfil],
    ["Needs review", s.needsReview],
    ["Customers", s.customers],
    ["Active products", s.products]
  ];
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("h1", { children: "Dashboard" }),
    /* @__PURE__ */ jsx("div", { className: "stat-grid", children: cards.map(([l, v]) => /* @__PURE__ */ jsxs("div", { className: "stat", children: [
      /* @__PURE__ */ jsx("span", { children: l }),
      /* @__PURE__ */ jsx("strong", { children: v })
    ] }, l)) }),
    s.newMessages > 0 && /* @__PURE__ */ jsxs("div", { className: "alert alert-info", children: [
      s.newMessages,
      " new contact message",
      s.newMessages === 1 ? "" : "s",
      ". ",
      /* @__PURE__ */ jsx(Link, { to: "/admin/messages", className: "link", children: "Read them" }),
      "."
    ] }),
    s.needsReview > 0 && /* @__PURE__ */ jsxs("div", { className: "alert alert-error", children: [
      s.needsReview,
      " order(s) were paid after stock ran out. Open ",
      /* @__PURE__ */ jsx(Link, { to: "/admin/orders?status=needs_review", className: "link", children: "Orders" }),
      " to resolve or refund them."
    ] }),
    /* @__PURE__ */ jsx("h2", { children: "Low stock" }),
    s.lowStock.length === 0 ? /* @__PURE__ */ jsx("p", { className: "muted", children: "Nothing running low." }) : /* @__PURE__ */ jsxs("table", { className: "table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { children: "Product" }),
        /* @__PURE__ */ jsx("th", { children: "Stock" }),
        /* @__PURE__ */ jsx("th", {})
      ] }) }),
      /* @__PURE__ */ jsx("tbody", { children: s.lowStock.map((p) => /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("td", { children: p.title }),
        /* @__PURE__ */ jsx("td", { children: p.stock }),
        /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: `/admin/products/${p.id}`, children: "Edit" }) })
      ] }, p.id)) })
    ] })
  ] });
}
const STATUSES = ["pending_payment", "confirmed", "processing", "shipped", "delivered", "cancelled", "needs_review"];
function AdminOrders() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const { data, loading, error } = useFetch(`/admin/orders?${sp.toString()}`);
  const set = (k, v) => {
    const n = new URLSearchParams(sp);
    v ? n.set(k, v) : n.delete(k);
    setSp(n);
  };
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("h1", { children: "Orders" }),
    /* @__PURE__ */ jsxs("div", { className: "toolbar", children: [
      /* @__PURE__ */ jsx("form", { onSubmit: (e) => {
        e.preventDefault();
        set("q", q.trim());
      }, children: /* @__PURE__ */ jsx("input", { placeholder: "Search name, email, phone, order no.", value: q, onChange: (e) => setQ(e.target.value) }) }),
      /* @__PURE__ */ jsxs("select", { value: sp.get("status") || "", onChange: (e) => set("status", e.target.value), children: [
        /* @__PURE__ */ jsx("option", { value: "", children: "All statuses" }),
        STATUSES.map((s) => /* @__PURE__ */ jsx("option", { value: s, children: STATUS_LABEL[s] }, s))
      ] }),
      /* @__PURE__ */ jsxs("select", { value: sp.get("paymentStatus") || "", onChange: (e) => set("paymentStatus", e.target.value), children: [
        /* @__PURE__ */ jsx("option", { value: "", children: "All payments" }),
        ["pending", "paid", "failed", "refunded"].map((s) => /* @__PURE__ */ jsx("option", { value: s, children: STATUS_LABEL[s] }, s))
      ] })
    ] }),
    /* @__PURE__ */ jsx(ErrorBox, { children: error && "Could not load orders." }),
    loading ? /* @__PURE__ */ jsx(PageLoader, {}) : /* @__PURE__ */ jsx("div", { className: "table-wrap", children: /* @__PURE__ */ jsxs("table", { className: "table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { children: "Order" }),
        /* @__PURE__ */ jsx("th", { children: "Customer" }),
        /* @__PURE__ */ jsx("th", { children: "Date" }),
        /* @__PURE__ */ jsx("th", { children: "Total" }),
        /* @__PURE__ */ jsx("th", { children: "Status" }),
        /* @__PURE__ */ jsx("th", { children: "Payment" })
      ] }) }),
      /* @__PURE__ */ jsxs("tbody", { children: [
        data == null ? void 0 : data.orders.map((o) => /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: `/admin/orders/${o.id}`, children: o.orderNo }) }),
          /* @__PURE__ */ jsxs("td", { children: [
            o.customer.name,
            /* @__PURE__ */ jsx("div", { className: "muted small", children: o.customer.phone })
          ] }),
          /* @__PURE__ */ jsx("td", { children: dateTime(o.createdAt) }),
          /* @__PURE__ */ jsx("td", { children: inr(o.total) }),
          /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(Badge, { value: o.status }) }),
          /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(Badge, { value: o.paymentStatus }) })
        ] }, o.id)),
        (data == null ? void 0 : data.orders.length) === 0 && /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { colSpan: "6", className: "muted", children: "No orders found." }) })
      ] })
    ] }) })
  ] });
}
function AdminOrderDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/admin/orders/${id}`);
  const [status, setStatus] = useState(null);
  const [note, setNote] = useState(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  if (error) return /* @__PURE__ */ jsx(ErrorBox, { children: "Order not found." });
  const { order: o, payments } = data;
  const curStatus = status ?? o.status;
  const curNote = note ?? o.adminNote ?? "";
  const save = async (body) => {
    setMsg("");
    setErr("");
    try {
      await api.patch(`/admin/orders/${o.id}`, body);
      setStatus(null);
      setNote(null);
      setMsg("Saved.");
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  };
  const refund = () => {
    if (window.confirm("Mark as refunded? Issue the actual refund from the Razorpay dashboard first. This only updates the record here.")) save({ paymentStatus: "refunded" });
  };
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("p", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/admin/orders", children: "← Orders" }) }),
    /* @__PURE__ */ jsxs("h1", { children: [
      "Order ",
      o.orderNo
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "badges", children: [
      /* @__PURE__ */ jsx(Badge, { value: o.status }),
      /* @__PURE__ */ jsx(Badge, { value: o.paymentStatus })
    ] }),
    /* @__PURE__ */ jsx(ErrorBox, { children: err }),
    /* @__PURE__ */ jsx(Notice, { children: msg }),
    /* @__PURE__ */ jsxs("div", { className: "two-col", children: [
      /* @__PURE__ */ jsxs("div", { className: "panel", children: [
        /* @__PURE__ */ jsx("h3", { children: "Customer" }),
        /* @__PURE__ */ jsxs("p", { children: [
          o.customer.name,
          /* @__PURE__ */ jsx("br", {}),
          o.customer.email,
          /* @__PURE__ */ jsx("br", {}),
          o.customer.phone
        ] }),
        /* @__PURE__ */ jsx("h3", { children: "Delivery address" }),
        /* @__PURE__ */ jsxs("p", { children: [
          o.address.line1,
          o.address.line2 && `, ${o.address.line2}`,
          /* @__PURE__ */ jsx("br", {}),
          o.address.city,
          ", ",
          o.address.state,
          " ",
          o.address.pincode
        ] }),
        /* @__PURE__ */ jsx("h3", { children: "Payment" }),
        /* @__PURE__ */ jsxs("p", { className: "small", children: [
          "Razorpay order: ",
          o.razorpayOrderId || "-",
          /* @__PURE__ */ jsx("br", {}),
          "Payment ID: ",
          o.razorpayPaymentId || "-",
          /* @__PURE__ */ jsx("br", {}),
          "Paid at: ",
          dateTime(o.paidAt)
        ] }),
        payments.length > 0 && /* @__PURE__ */ jsxs("table", { className: "table small", children: [
          /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("th", { children: "Payment" }),
            /* @__PURE__ */ jsx("th", { children: "Status" }),
            /* @__PURE__ */ jsx("th", { children: "Source" })
          ] }) }),
          /* @__PURE__ */ jsx("tbody", { children: payments.map((p) => /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("td", { children: p.razorpay_payment_id }),
            /* @__PURE__ */ jsx("td", { children: p.status }),
            /* @__PURE__ */ jsx("td", { children: p.source })
          ] }, p.razorpay_payment_id)) })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "panel", children: [
        /* @__PURE__ */ jsx("h3", { children: "Items" }),
        o.items.map((i, n) => /* @__PURE__ */ jsxs("div", { className: "sum-line", children: [
          /* @__PURE__ */ jsxs("span", { children: [
            i.title,
            i.variant ? ` (${i.variant})` : "",
            " × ",
            i.quantity
          ] }),
          /* @__PURE__ */ jsx("span", { children: inr(i.price * i.quantity) })
        ] }, n)),
        /* @__PURE__ */ jsx("hr", {}),
        /* @__PURE__ */ jsxs("div", { className: "sum-line", children: [
          /* @__PURE__ */ jsx("span", { children: "Shipping" }),
          /* @__PURE__ */ jsx("span", { children: inr(o.shipping) })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "sum-line total", children: [
          /* @__PURE__ */ jsx("span", { children: "Total" }),
          /* @__PURE__ */ jsx("span", { children: inr(o.total) })
        ] }),
        /* @__PURE__ */ jsx("h3", { children: "Update order" }),
        /* @__PURE__ */ jsxs("label", { className: "field", children: [
          /* @__PURE__ */ jsx("span", { children: "Order status" }),
          /* @__PURE__ */ jsx("select", { value: curStatus, onChange: (e) => setStatus(e.target.value), children: STATUSES.map((s) => /* @__PURE__ */ jsx("option", { value: s, children: STATUS_LABEL[s] }, s)) })
        ] }),
        /* @__PURE__ */ jsxs("label", { className: "field", children: [
          /* @__PURE__ */ jsx("span", { children: "Internal note (e.g. courier / tracking no.)" }),
          /* @__PURE__ */ jsx("textarea", { rows: "2", maxLength: 500, value: curNote, onChange: (e) => setNote(e.target.value) })
        ] }),
        /* @__PURE__ */ jsx("button", { className: "btn", onClick: () => save({ status: curStatus, adminNote: curNote }), children: "Save changes" }),
        o.paymentStatus === "paid" && /* @__PURE__ */ jsx("button", { className: "btn btn-ghost", onClick: refund, children: "Mark refunded" }),
        /* @__PURE__ */ jsx("p", { className: "muted small", children: 'Payment status can only become "Paid" through Razorpay verification, never by hand.' })
      ] })
    ] })
  ] });
}
function StockCell({ p, onSaved, onError }) {
  const [v, setV] = useState(String(p.stock));
  const dirty = Number(v) !== p.stock;
  const save = async () => {
    try {
      await api.patch(`/admin/products/${p.id}/stock`, { stock: parseInt(v, 10) });
      onSaved();
    } catch (e) {
      onError(errorMessage(e));
    }
  };
  return /* @__PURE__ */ jsxs("span", { className: "stock-edit", children: [
    /* @__PURE__ */ jsx("input", { type: "number", min: "0", value: v, onChange: (e) => setV(e.target.value), "aria-label": `Stock for ${p.title}` }),
    dirty && /* @__PURE__ */ jsx("button", { className: "btn btn-sm", onClick: save, children: "Save" })
  ] });
}
function AdminProducts() {
  const { data, loading, error, reload } = useFetch("/admin/products");
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const PER = 50;
  const del = async (p) => {
    if (!window.confirm(`Delete "${p.title}"? Past orders keep their own copy of the details.`)) return;
    try {
      await api.del(`/admin/products/${p.id}`);
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  };
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  const matches = ((data == null ? void 0 : data.products) || []).filter((p) => `${p.title} ${p.brand || ""} ${p.model || ""}`.toLowerCase().includes(filter.toLowerCase()));
  const pages = Math.max(1, Math.ceil(matches.length / PER));
  const cur = Math.min(page, pages);
  const list = matches.slice((cur - 1) * PER, cur * PER);
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsxs("div", { className: "section-head", children: [
      /* @__PURE__ */ jsx("h1", { children: "Products" }),
      /* @__PURE__ */ jsx(Link, { className: "btn", to: "/admin/products/new", children: "+ Add product" })
    ] }),
    /* @__PURE__ */ jsx(ErrorBox, { children: error ? "Could not load products." : err }),
    /* @__PURE__ */ jsx("div", { className: "toolbar", children: /* @__PURE__ */ jsx("input", { placeholder: "Filter products", value: filter, onChange: (e) => {
      setFilter(e.target.value);
      setPage(1);
    } }) }),
    /* @__PURE__ */ jsx("div", { className: "table-wrap", children: /* @__PURE__ */ jsxs("table", { className: "table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", {}),
        /* @__PURE__ */ jsx("th", { children: "Product" }),
        /* @__PURE__ */ jsx("th", { children: "Category" }),
        /* @__PURE__ */ jsx("th", { children: "Price" }),
        /* @__PURE__ */ jsx("th", { children: "Stock" }),
        /* @__PURE__ */ jsx("th", { children: "Status" }),
        /* @__PURE__ */ jsx("th", {})
      ] }) }),
      /* @__PURE__ */ jsxs("tbody", { children: [
        list.map((p) => {
          var _a, _b;
          return /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx("img", { className: "thumb", src: ((_a = p.images[0]) == null ? void 0 : _a.url) || "/placeholder.svg", alt: "" }) }),
            /* @__PURE__ */ jsxs("td", { children: [
              /* @__PURE__ */ jsx("strong", { children: p.title }),
              /* @__PURE__ */ jsx("div", { className: "muted small", children: [p.brand, p.model].filter(Boolean).join(" · ") })
            ] }),
            /* @__PURE__ */ jsx("td", { children: ((_b = p.category) == null ? void 0 : _b.name) || "-" }),
            /* @__PURE__ */ jsx("td", { children: p.price > 0 ? /* @__PURE__ */ jsxs(Fragment, { children: [
              p.variants.length > 1 ? "From " : "",
              inr(p.price)
            ] }) : /* @__PURE__ */ jsx("span", { className: "muted", children: "Not set" }) }),
            /* @__PURE__ */ jsx("td", { children: p.variants.length ? /* @__PURE__ */ jsxs("span", { children: [
              p.stock,
              " ",
              /* @__PURE__ */ jsxs("small", { className: "muted", children: [
                "in ",
                p.variants.length,
                " option",
                p.variants.length === 1 ? "" : "s"
              ] })
            ] }) : /* @__PURE__ */ jsx(StockCell, { p, onSaved: reload, onError: setErr }, p.stock) }),
            /* @__PURE__ */ jsx("td", { children: p.isActive ? "Active" : "Hidden" }),
            /* @__PURE__ */ jsxs("td", { className: "actions", children: [
              /* @__PURE__ */ jsx(Link, { className: "link", to: `/admin/products/${p.id}`, children: "Edit" }),
              /* @__PURE__ */ jsx("button", { className: "link-btn danger", onClick: () => del(p), children: "Delete" })
            ] })
          ] }, p.id);
        }),
        list.length === 0 && /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { colSpan: "7", className: "muted", children: "No products." }) })
      ] })
    ] }) }),
    matches.length > PER && /* @__PURE__ */ jsxs("div", { className: "pager", children: [
      /* @__PURE__ */ jsx("button", { className: "btn btn-ghost btn-sm", disabled: cur <= 1, onClick: () => setPage(cur - 1), children: "← Previous" }),
      /* @__PURE__ */ jsxs("span", { children: [
        (cur - 1) * PER + 1,
        "–",
        Math.min(cur * PER, matches.length),
        " of ",
        matches.length
      ] }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-ghost btn-sm", disabled: cur >= pages, onClick: () => setPage(cur + 1), children: "Next →" })
    ] })
  ] });
}
const blank = { title: "", brand: "", model: "", categoryId: "", price: "", stock: "0", description: "", isActive: true };
function AdminProductForm() {
  var _a;
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const cats = useFetch("/admin/categories");
  const existing = useFetch(editing ? `/admin/products/${id}` : null);
  const [f, setF] = useState(blank);
  const [specs, setSpecs] = useState([{ k: "", v: "" }]);
  const [variants, setVariants] = useState([]);
  const [images, setImages] = useState([]);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    var _a2, _b;
    const p = (_a2 = existing.data) == null ? void 0 : _a2.product;
    if (!p) return;
    setF({ title: p.title, brand: p.brand || "", model: p.model || "", categoryId: ((_b = p.category) == null ? void 0 : _b.id) ? String(p.category.id) : "", price: String(p.price), stock: String(p.stock), description: p.description, isActive: p.isActive });
    const rows = Object.entries(p.specs || {}).map(([k, v]) => ({ k, v }));
    setSpecs(rows.length ? rows : [{ k: "", v: "" }]);
    setImages(p.images);
    setVariants((p.variants || []).map((v) => ({
      id: v.id,
      label: v.label,
      price: String(v.price),
      stock: String(v.stock),
      isActive: v.isActive,
      specs: Object.entries(v.specs || {}).map(([k, val]) => ({ k, v: val }))
    })));
  }, [existing.data]);
  if (editing && existing.loading) return /* @__PURE__ */ jsx(PageLoader, {});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const setVar = (i, patchObj) => setVariants(variants.map((v, n) => n === i ? { ...v, ...patchObj } : v));
  const setVarSpec = (i, j, key, val) => setVar(i, { specs: variants[i].specs.map((s, n) => n === j ? { ...s, [key]: val } : s) });
  const addVariant = () => setVariants([...variants, { label: "", price: "", stock: "0", isActive: true, specs: [{ k: "RAM", v: "" }, { k: "Storage", v: "" }] }]);
  const moveVar = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= variants.length) return;
    const next = [...variants];
    [next[i], next[j]] = [next[j], next[i]];
    setVariants(next);
  };
  const setSpec = (i, key, val) => setSpecs(specs.map((s, n) => n === i ? { ...s, [key]: val } : s));
  const move = async (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    setImages(next);
    try {
      await api.put(`/admin/products/${id}/images/order`, { ids: next.map((x) => x.id) });
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const removeImage = async (img) => {
    if (!window.confirm("Delete this image?")) return;
    try {
      await api.del(`/admin/images/${img.id}`);
      setImages(images.filter((x) => x.id !== img.id));
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      title: f.title,
      brand: f.brand || null,
      model: f.model || null,
      categoryId: f.categoryId ? Number(f.categoryId) : null,
      description: f.description,
      isActive: f.isActive,
      // With options, price and stock come from the options; without, from the two fields above
      ...variants.length ? {} : { price: Number(f.price), stock: parseInt(f.stock, 10) },
      variants: variants.map((v) => ({
        ...v.id ? { id: v.id } : {},
        label: v.label.trim(),
        price: Number(v.price),
        stock: parseInt(v.stock, 10) || 0,
        isActive: v.isActive,
        specs: Object.fromEntries(v.specs.filter((s) => s.k.trim()).map((s) => [s.k.trim(), s.v.trim()]))
      })),
      specs: Object.fromEntries(specs.filter((s) => s.k.trim()).map((s) => [s.k.trim(), s.v.trim()]))
    };
    try {
      const { product } = editing ? await api.put(`/admin/products/${id}`, body) : await api.post("/admin/products", body);
      if (files.length) {
        const form = new FormData();
        files.forEach((file) => form.append("images", file));
        try {
          await api.upload(`/admin/products/${product.id}/images`, form);
        } catch (ue) {
          setError(`Product saved, but images failed: ${errorMessage(ue)}`);
          setBusy(false);
          if (!editing) nav(`/admin/products/${product.id}`, { replace: true });
          return;
        }
      }
      nav("/admin/products");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("p", { children: /* @__PURE__ */ jsx(Link, { className: "link", to: "/admin/products", children: "← Products" }) }),
    /* @__PURE__ */ jsx("h1", { children: editing ? "Edit product" : "Add product" }),
    /* @__PURE__ */ jsx(ErrorBox, { children: error }),
    /* @__PURE__ */ jsxs("form", { onSubmit: submit, className: "panel product-form", children: [
      /* @__PURE__ */ jsxs("div", { className: "form-grid", children: [
        /* @__PURE__ */ jsx(Field, { label: "Title", children: /* @__PURE__ */ jsx("input", { required: true, minLength: 3, value: f.title, onChange: set("title") }) }),
        /* @__PURE__ */ jsx(Field, { label: "Category", children: /* @__PURE__ */ jsxs("select", { value: f.categoryId, onChange: set("categoryId"), children: [
          /* @__PURE__ */ jsx("option", { value: "", children: "Uncategorised" }),
          (_a = cats.data) == null ? void 0 : _a.categories.map((c) => /* @__PURE__ */ jsx("option", { value: c.id, children: c.name }, c.id))
        ] }) }),
        /* @__PURE__ */ jsx(Field, { label: "Brand", children: /* @__PURE__ */ jsx("input", { value: f.brand, onChange: set("brand") }) }),
        /* @__PURE__ */ jsx(Field, { label: "Model", children: /* @__PURE__ */ jsx("input", { value: f.model, onChange: set("model") }) }),
        variants.length === 0 ? /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsx(Field, { label: "Price (₹, GST inclusive)", children: /* @__PURE__ */ jsx("input", { required: true, type: "number", min: "0", step: "0.01", value: f.price, onChange: set("price") }) }),
          /* @__PURE__ */ jsx(Field, { label: "Stock quantity", children: /* @__PURE__ */ jsx("input", { required: true, type: "number", min: "0", step: "1", value: f.stock, onChange: set("stock") }) })
        ] }) : /* @__PURE__ */ jsx("p", { className: "muted small opt-note", children: 'Price and stock are set for each option below. The shop shows the lowest price as "From".' })
      ] }),
      /* @__PURE__ */ jsx(Field, { label: "Description", children: /* @__PURE__ */ jsx("textarea", { rows: "6", value: f.description, onChange: set("description") }) }),
      /* @__PURE__ */ jsx("h3", { children: "Specifications" }),
      specs.map((s, i) => /* @__PURE__ */ jsxs("div", { className: "spec-row", children: [
        /* @__PURE__ */ jsx("input", { placeholder: "e.g. RAM", value: s.k, onChange: (e) => setSpec(i, "k", e.target.value) }),
        /* @__PURE__ */ jsx("input", { placeholder: "e.g. 16 GB DDR4", value: s.v, onChange: (e) => setSpec(i, "v", e.target.value) }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "link-btn danger", onClick: () => setSpecs(specs.length > 1 ? specs.filter((_, n) => n !== i) : [{ k: "", v: "" }]), children: "Remove" })
      ] }, i)),
      /* @__PURE__ */ jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setSpecs([...specs, { k: "", v: "" }]), children: "+ Add specification" }),
      /* @__PURE__ */ jsx("h3", { children: "Options with different prices (optional)" }),
      /* @__PURE__ */ jsx("p", { className: "muted small", children: "Sell the same laptop in different specifications, for example 8 GB / 256 GB and 16 GB / 512 GB, each with its own price and stock. Customers choose one on the product page. Leave empty for a single price." }),
      variants.map((v, i) => /* @__PURE__ */ jsxs("div", { className: "opt-card", children: [
        /* @__PURE__ */ jsxs("div", { className: "opt-head", children: [
          /* @__PURE__ */ jsxs("strong", { children: [
            "Option ",
            i + 1
          ] }),
          /* @__PURE__ */ jsxs("span", { className: "opt-actions", children: [
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => moveVar(i, -1), disabled: i === 0, "aria-label": "Move option up", children: "↑" }),
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => moveVar(i, 1), disabled: i === variants.length - 1, "aria-label": "Move option down", children: "↓" }),
            /* @__PURE__ */ jsx("button", { type: "button", className: "link-btn danger", onClick: () => setVariants(variants.filter((_, n) => n !== i)), children: "Remove option" })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "form-grid", children: [
          /* @__PURE__ */ jsx(Field, { label: "Name shown to customers", children: /* @__PURE__ */ jsx("input", { required: true, maxLength: 80, placeholder: "e.g. 16 GB RAM / 512 GB SSD", value: v.label, onChange: (e) => setVar(i, { label: e.target.value }) }) }),
          /* @__PURE__ */ jsx(Field, { label: "Price (₹, GST inclusive)", hint: "Leave empty or 0 to show “Price on request”", children: /* @__PURE__ */ jsx("input", { type: "number", min: "0", step: "0.01", value: v.price, onChange: (e) => setVar(i, { price: e.target.value }) }) }),
          /* @__PURE__ */ jsx(Field, { label: "Stock quantity", children: /* @__PURE__ */ jsx("input", { required: true, type: "number", min: "0", step: "1", value: v.stock, onChange: (e) => setVar(i, { stock: e.target.value }) }) })
        ] }),
        /* @__PURE__ */ jsxs("label", { className: "check", children: [
          /* @__PURE__ */ jsx("input", { type: "checkbox", checked: v.isActive, onChange: (e) => setVar(i, { isActive: e.target.checked }) }),
          " Show this option in the shop"
        ] }),
        /* @__PURE__ */ jsx("p", { className: "muted small", children: "Specifications that differ for this option (they replace the matching rows in the product's specifications):" }),
        v.specs.map((s, j) => /* @__PURE__ */ jsxs("div", { className: "spec-row", children: [
          /* @__PURE__ */ jsx("input", { placeholder: "e.g. RAM", value: s.k, onChange: (e) => setVarSpec(i, j, "k", e.target.value) }),
          /* @__PURE__ */ jsx("input", { placeholder: "e.g. 16 GB DDR4", value: s.v, onChange: (e) => setVarSpec(i, j, "v", e.target.value) }),
          /* @__PURE__ */ jsx("button", { type: "button", className: "link-btn danger", onClick: () => setVar(i, { specs: v.specs.length > 1 ? v.specs.filter((_, n) => n !== j) : [{ k: "", v: "" }] }), children: "Remove" })
        ] }, j)),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setVar(i, { specs: [...v.specs, { k: "", v: "" }] }), children: "+ Add specification" })
      ] }, v.id || `new-${i}`)),
      /* @__PURE__ */ jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: addVariant, children: "+ Add an option" }),
      /* @__PURE__ */ jsx("h3", { children: "Images" }),
      /* @__PURE__ */ jsx("p", { className: "muted small", children: "JPG, PNG or WEBP, up to 5 MB each. The first image is the cover." }),
      /* @__PURE__ */ jsxs("div", { className: "img-grid", children: [
        images.map((img, i) => /* @__PURE__ */ jsxs("div", { className: "img-tile", children: [
          /* @__PURE__ */ jsx("img", { src: img.url, alt: "" }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => move(i, -1), disabled: i === 0, "aria-label": "Move earlier", children: "←" }),
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => move(i, 1), disabled: i === images.length - 1, "aria-label": "Move later", children: "→" }),
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => removeImage(img), "aria-label": "Delete image", children: "✕" })
          ] })
        ] }, img.id)),
        files.map((file, i) => /* @__PURE__ */ jsxs("div", { className: "img-tile new", children: [
          /* @__PURE__ */ jsx("img", { src: URL.createObjectURL(file), alt: "" }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("span", { className: "small", children: "New" }),
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setFiles(files.filter((_, n) => n !== i)), "aria-label": "Remove", children: "✕" })
          ] })
        ] }, file.name + i))
      ] }),
      /* @__PURE__ */ jsx("input", { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, onChange: (e) => {
        setFiles([...files, ...Array.from(e.target.files)].slice(0, 8));
        e.target.value = "";
      } }),
      /* @__PURE__ */ jsxs("label", { className: "check", children: [
        /* @__PURE__ */ jsx("input", { type: "checkbox", checked: f.isActive, onChange: set("isActive") }),
        " Visible in the shop"
      ] }),
      /* @__PURE__ */ jsx("button", { className: "btn btn-lg", disabled: busy, children: busy ? "Saving…" : editing ? "Save product" : "Create product" })
    ] })
  ] });
}
function AdminCategories() {
  const { data, loading, reload } = useFetch("/admin/categories");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const run = async (fn) => {
    setErr("");
    try {
      await fn();
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  };
  const add = (e) => {
    e.preventDefault();
    run(async () => {
      await api.post("/admin/categories", { name });
      setName("");
    });
  };
  const rename = (c) => {
    const n = window.prompt("New category name", c.name);
    if (n && n.trim() !== c.name) run(() => api.put(`/admin/categories/${c.id}`, { name: n.trim() }));
  };
  const del = (c) => {
    if (window.confirm(`Delete "${c.name}"? Its ${c.productCount} product(s) become uncategorised.`)) run(() => api.del(`/admin/categories/${c.id}`));
  };
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("h1", { children: "Categories" }),
    /* @__PURE__ */ jsx(ErrorBox, { children: err }),
    /* @__PURE__ */ jsxs("form", { className: "toolbar", onSubmit: add, children: [
      /* @__PURE__ */ jsx("input", { required: true, minLength: 2, placeholder: "New category name", value: name, onChange: (e) => setName(e.target.value) }),
      /* @__PURE__ */ jsx("button", { className: "btn", children: "Add category" })
    ] }),
    /* @__PURE__ */ jsxs("table", { className: "table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { children: "Name" }),
        /* @__PURE__ */ jsx("th", { children: "Products" }),
        /* @__PURE__ */ jsx("th", {})
      ] }) }),
      /* @__PURE__ */ jsx("tbody", { children: data == null ? void 0 : data.categories.map((c) => /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("td", { children: c.name }),
        /* @__PURE__ */ jsx("td", { children: c.productCount }),
        /* @__PURE__ */ jsxs("td", { className: "actions", children: [
          /* @__PURE__ */ jsx("button", { className: "link-btn", onClick: () => rename(c), children: "Rename" }),
          /* @__PURE__ */ jsx("button", { className: "link-btn danger", onClick: () => del(c), children: "Delete" })
        ] })
      ] }, c.id)) })
    ] })
  ] });
}
function AdminCustomers() {
  const { data, loading, error } = useFetch("/admin/customers");
  if (loading) return /* @__PURE__ */ jsx(PageLoader, {});
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("h1", { children: "Customers" }),
    /* @__PURE__ */ jsx(ErrorBox, { children: error && "Could not load customers." }),
    /* @__PURE__ */ jsx("div", { className: "table-wrap", children: /* @__PURE__ */ jsxs("table", { className: "table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { children: "Name" }),
        /* @__PURE__ */ jsx("th", { children: "Email" }),
        /* @__PURE__ */ jsx("th", { children: "Phone" }),
        /* @__PURE__ */ jsx("th", { children: "Joined" }),
        /* @__PURE__ */ jsx("th", { children: "Paid orders" }),
        /* @__PURE__ */ jsx("th", { children: "Total spent" })
      ] }) }),
      /* @__PURE__ */ jsxs("tbody", { children: [
        data == null ? void 0 : data.customers.map((c) => /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: c.name }),
          /* @__PURE__ */ jsx("td", { children: c.email }),
          /* @__PURE__ */ jsx("td", { children: c.phone }),
          /* @__PURE__ */ jsx("td", { children: new Date(c.joinedAt).toLocaleDateString("en-IN") }),
          /* @__PURE__ */ jsx("td", { children: c.paidOrders }),
          /* @__PURE__ */ jsx("td", { children: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(c.totalSpent) })
        ] }, c.id)),
        (data == null ? void 0 : data.customers.length) === 0 && /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { colSpan: "6", className: "muted", children: "No customers yet." }) })
      ] })
    ] }) })
  ] });
}
function App() {
  return /* @__PURE__ */ jsxs(Routes, { children: [
    /* @__PURE__ */ jsx(Route, { path: "/admin/login", element: /* @__PURE__ */ jsx(AdminLogin, {}) }),
    /* @__PURE__ */ jsxs(Route, { path: "/admin", element: /* @__PURE__ */ jsx(AdminLayout, {}), children: [
      /* @__PURE__ */ jsx(Route, { index: true, element: /* @__PURE__ */ jsx(Dashboard, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "orders", element: /* @__PURE__ */ jsx(AdminOrders, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "orders/:id", element: /* @__PURE__ */ jsx(AdminOrderDetail, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "products", element: /* @__PURE__ */ jsx(AdminProducts, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "products/new", element: /* @__PURE__ */ jsx(AdminProductForm, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "products/:id", element: /* @__PURE__ */ jsx(AdminProductForm, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "messages", element: /* @__PURE__ */ jsx(AdminMessages, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "categories", element: /* @__PURE__ */ jsx(AdminCategories, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "customers", element: /* @__PURE__ */ jsx(AdminCustomers, {}) })
    ] }),
    /* @__PURE__ */ jsxs(Route, { element: /* @__PURE__ */ jsx(ShopLayout, {}), children: [
      /* @__PURE__ */ jsx(Route, { index: true, element: /* @__PURE__ */ jsx(Home, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "about", element: /* @__PURE__ */ jsx(About, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "contact", element: /* @__PURE__ */ jsx(Contact, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "privacy-policy", element: /* @__PURE__ */ jsx(Privacy, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "category/:slug", element: /* @__PURE__ */ jsx(Catalogue, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "catalogue", element: /* @__PURE__ */ jsx(Catalogue, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "product/:slug", element: /* @__PURE__ */ jsx(ProductDetails, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "cart", element: /* @__PURE__ */ jsx(Cart, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "checkout", element: /* @__PURE__ */ jsx(RequireAuth, { children: /* @__PURE__ */ jsx(Checkout, {}) }) }),
      /* @__PURE__ */ jsx(Route, { path: "login", element: /* @__PURE__ */ jsx(Login, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "register", element: /* @__PURE__ */ jsx(Register, {}) }),
      /* @__PURE__ */ jsx(Route, { path: "account/orders", element: /* @__PURE__ */ jsx(RequireAuth, { children: /* @__PURE__ */ jsx(OrderList, {}) }) }),
      /* @__PURE__ */ jsx(Route, { path: "account/orders/:id", element: /* @__PURE__ */ jsx(RequireAuth, { children: /* @__PURE__ */ jsx(OrderDetail, {}) }) }),
      /* @__PURE__ */ jsx(Route, { path: "*", element: /* @__PURE__ */ jsx(NotFound, {}) })
    ] })
  ] });
}
function render(url, { data, site }) {
  const collector = [];
  const html = renderToString(
    /* @__PURE__ */ jsx(StaticRouter, { location: url, children: /* @__PURE__ */ jsx(SiteProvider, { site, children: /* @__PURE__ */ jsx(DataProvider, { data, children: /* @__PURE__ */ jsx(HeadProvider, { collector, children: /* @__PURE__ */ jsx(AuthProvider, { children: /* @__PURE__ */ jsx(CartProvider, { children: /* @__PURE__ */ jsx(App, {}) }) }) }) }) }) })
  );
  return { html, headHtml: serializeHead(collector) };
}
export {
  render
};
