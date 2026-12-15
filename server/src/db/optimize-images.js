import fs from 'fs/promises';
import path from 'path';
import { UPLOAD_DIR } from '../lib/upload.js';
import { WIDTHS, makeVariants, variantPath } from '../lib/images.js';

// Creates the WebP copies for photos uploaded before image optimisation existed.  npm run optimize:images
const files = (await fs.readdir(UPLOAD_DIR)).filter((f) => /\.(jpe?g|png)$/i.test(f));
let done = 0;
for (const f of files) {
  const full = path.join(UPLOAD_DIR, f);
  const missing = await Promise.all(WIDTHS.map((w) => fs.access(variantPath(full, w)).then(() => false, () => true)));
  if (missing.some(Boolean)) { await makeVariants(full); done++; }
}
console.log(`Checked ${files.length} image(s); created WebP copies for ${done}.`);
