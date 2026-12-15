// Serves the WebP copies (400/800/1200 px) that the server creates for every uploaded photo, with the
// original JPG/PNG as a fallback. width/height reserve space so the page never jumps while loading.
const WIDTHS = [400, 800, 1200];
const isUpload = (s) => /^\/uploads\/[^?]+\.(jpe?g|png)$/i.test(s || '');

export default function ResponsiveImage({ src, alt = '', width = 800, height = 600, sizes = '100vw', eager = false, priority = false, ...rest }) {
  const img = (
    <img src={src || '/placeholder.svg'} alt={alt} width={width} height={height} loading={eager ? 'eager' : 'lazy'} decoding="async"
      {...(priority ? { fetchpriority: 'high' } : {})} {...rest} />
  );
  if (!isUpload(src)) return img;
  const base = src.replace(/\.[^.]+$/, '');
  return (
    <picture>
      <source type="image/webp" sizes={sizes} srcSet={WIDTHS.map((w) => `${base}-${w}.webp ${w}w`).join(', ')} />
      {img}
    </picture>
  );
}
