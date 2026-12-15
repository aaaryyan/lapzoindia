// Which URLs does the React app serve?  Public pages are server-rendered; private ones are not.
const PUBLIC = [
  ['home', /^\/$/], ['about', /^\/about$/], ['contact', /^\/contact$/], ['privacy', /^\/privacy-policy$/],
  ['catalogue', /^\/catalogue$/], ['category', /^\/category\/([a-z0-9-]+)$/], ['product', /^\/product\/([a-z0-9-]+)$/],
];
const PRIVATE = [/^\/cart$/, /^\/checkout$/, /^\/login$/, /^\/register$/, /^\/account\/orders(\/\d+)?$/, /^\/admin(\/.*)?$/];

export function matchRoute(pathname) {
  for (const [name, re] of PUBLIC) {
    const m = pathname.match(re);
    if (m) return { kind: 'ssr', name, params: { slug: m[1] } };
  }
  if (PRIVATE.some((re) => re.test(pathname))) return { kind: 'private' };
  return { kind: 'unknown' };
}
