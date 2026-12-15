import fs from 'fs/promises';
import sharp from 'sharp';

// Every uploaded product photo is: auto-rotated, stripped of metadata (e.g. GPS), capped at 1600 px,
// recompressed, and gets WebP copies at 400 / 800 / 1200 px for fast responsive delivery.
export const WIDTHS = [400, 800, 1200];
export const variantPath = (file, w) => file.replace(/\.[^.]+$/, '') + `-${w}.webp`;

export async function makeVariants(file) {
  for (const w of WIDTHS) {
    await sharp(file).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(variantPath(file, w));
  }
}

export async function processImage(file) {
  const meta = await sharp(file).metadata(); // throws if the file is not a real image
  if (!['jpeg', 'png', 'webp'].includes(meta.format)) throw new Error('Unsupported image format');
  const tmp = `${file}.tmp`;
  let pipe = sharp(file).rotate().resize({ width: 1600, withoutEnlargement: true });
  pipe = meta.format === 'png' ? pipe.png({ compressionLevel: 9 }) : meta.format === 'webp' ? pipe.webp({ quality: 85 }) : pipe.jpeg({ quality: 85, mozjpeg: true });
  await pipe.toFile(tmp);
  await fs.rename(tmp, file);
  await makeVariants(file);
}
