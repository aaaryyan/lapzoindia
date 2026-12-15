// Generates the favicon / logo / social-share image in client/public.  Run: node scripts/brand-assets.mjs
import sharp from 'sharp';
import fs from 'fs';
const out = new URL('../../client/public/', import.meta.url).pathname;
const O = '#f28c1b';

const mark = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<rect width="512" height="512" rx="96" fill="#000"/>
<circle cx="256" cy="256" r="196" fill="none" stroke="${O}" stroke-width="10" opacity=".55"/>
<text x="256" y="318" text-anchor="middle" font-family="Georgia, 'DejaVu Serif', serif" font-size="230" font-weight="700" fill="#fdf3e6">L</text>
<circle cx="372" cy="318" r="17" fill="${O}"/></svg>`;

fs.writeFileSync(out + 'favicon.svg', mark(64));
await sharp(Buffer.from(mark(512))).png().toFile(out + 'logo.png');
await sharp(Buffer.from(mark(180))).png().toFile(out + 'apple-touch-icon.png');

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><radialGradient id="g" cx="82%" cy="22%" r="70%"><stop offset="0" stop-color="${O}" stop-opacity=".45"/><stop offset="1" stop-color="${O}" stop-opacity="0"/></radialGradient></defs>
<rect width="1200" height="630" fill="#000"/><rect width="1200" height="630" fill="url(#g)"/>
<circle cx="980" cy="200" r="260" fill="none" stroke="${O}" stroke-width="2" opacity=".5"/>
<circle cx="980" cy="200" r="340" fill="none" stroke="#fdf3e6" stroke-width="1" opacity=".12"/>
<text x="90" y="150" font-family="Georgia, 'DejaVu Serif', serif" font-size="46" letter-spacing="14" fill="#fdf3e6">LAPZO<tspan fill="${O}">.</tspan></text>
<text x="90" y="330" font-family="Georgia, 'DejaVu Serif', serif" font-size="84" fill="#fdf3e6">Laptops, motherboards</text>
<text x="90" y="428" font-family="Georgia, 'DejaVu Serif', serif" font-size="84" font-style="italic" fill="${O}">&amp; screens.</text>
<rect x="90" y="470" width="120" height="3" fill="${O}"/>
<text x="90" y="530" font-family="Arial, 'DejaVu Sans', sans-serif" font-size="28" letter-spacing="6" fill="#fdf3e6" opacity=".75">NEHRU PLACE  ·  NEW DELHI</text></svg>`;
await sharp(Buffer.from(og)).png().toFile(out + 'og-default.png');
for (const f of ['favicon.svg', 'logo.png', 'apple-touch-icon.png', 'og-default.png']) console.log(f, fs.statSync(out + f).size, 'bytes');
