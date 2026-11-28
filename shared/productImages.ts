// Optimize only unsigned, versioned public Cloudinary raster images. Preserve stored originals and crop coordinates.
export function productImageUrl(original: string, width: number): string {
  if (!original || !Number.isFinite(width)) return original;
  try {
    const url = new URL(original);
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com' || url.search || url.hash) return original;
    if (!/^\/[^/]+\/image\/upload\/(?:c_crop,x_\d+,y_\d+,w_\d+,h_\d+\/)?v\d+\/.+\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) return original;
    const size = Math.max(80, Math.min(2000, Math.round(width)));
    return original.replace(/\/v\d+\//, match => '/f_auto,q_auto,c_limit,w_' + size + match);
  } catch { return original; }
}
export function productImageSrcSet(original: string, widths: number[]): string | undefined {
  if (!widths.length || productImageUrl(original, widths[0]) === original) return undefined;
  return widths.map(width => productImageUrl(original, width) + ' ' + width + 'w').join(', ');
}
