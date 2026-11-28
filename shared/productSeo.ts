export const PRODUCT_SEO_LIMITS = { seoTitle: 70, seoDescription: 160, imageAlt: 180 } as const;
type ProductSeoFields = { seoTitle?: unknown; seoDescription?: unknown; imageAlt?: unknown };
type ProductSeoInput = ProductSeoFields & { title: string; description?: string; category?: string };
export function cleanSeoText(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, limit).trim() : '';
}
export function sanitizeProductSeo(value: ProductSeoFields) {
  return {
    seoTitle: cleanSeoText(value.seoTitle, PRODUCT_SEO_LIMITS.seoTitle),
    seoDescription: cleanSeoText(value.seoDescription, PRODUCT_SEO_LIMITS.seoDescription),
    imageAlt: cleanSeoText(value.imageAlt, PRODUCT_SEO_LIMITS.imageAlt),
  };
}
function productKind(category?: string): string {
  const c = (category || '').toLowerCase().replace(/[-\s]/g, '');
  if (c.includes('keychain')) return c.includes('pipecleaner') ? 'Handmade Pipe Cleaner Keychain' : 'Handmade Keychain';
  if (c.includes('bouquet')) return c.includes('pipecleaner') ? 'Handmade Pipe Cleaner Flower Bouquet' : c.includes('ribbon') ? 'Handmade Ribbon Flower Bouquet' : 'Handmade Flower Bouquet';
  return '';
}
export function productSearchTitle(product: ProductSeoInput): string {
  const custom = sanitizeProductSeo(product).seoTitle;
  const name = cleanSeoText(product.title, 140) || 'Handmade gift';
  const kind = productKind(product.category);
  const words = kind.split(' ');
  const nameWords = name.toLowerCase().split(/\W+/);
  const noun = words[words.length - 1] || '';
  const hasNoun = noun && new RegExp('\\b' + noun + 's?$', 'i').test(name);
  const extra = words.filter(word => word && !nameWords.includes(word.toLowerCase()) && (!hasNoun || !['Handmade', noun].includes(word)));
  const automatic = !kind || !extra.length ? name : hasNoun
    ? name.replace(new RegExp('\\b' + noun + 's?$', 'i'), match => [...extra, match].join(' '))
    : [name, ...extra].join(' ');
  const descriptive = custom || automatic;
  const suffix = ' | Jame Bouquets';
  const withoutBrand = descriptive.replace(/\s*\|\s*Jame Bouquets\s*$/i, '');
  return cleanSeoText(withoutBrand, 80 - suffix.length) + suffix;
}
export function productSearchDescription(product: ProductSeoInput): string {
  return sanitizeProductSeo(product).seoDescription || cleanSeoText(product.description, 160) || cleanSeoText('Explore ' + product.title + ' from Jame Bouquets. View product photos, available options and delivery details.', 160);
}
export function productImageAlt(product: ProductSeoInput, sizeName?: string, index = 0): string {
  const base = sanitizeProductSeo(product).imageAlt || cleanSeoText(product.title, 140) || 'Handmade gift';
  return cleanSeoText([base, sizeName, index > 0 ? 'Photo ' + (index + 1) : ''].filter(Boolean).join(', '), 180);
}
export function productBreadcrumbs(product: { id: string; title: string }) {
  const origin = 'https://jamebouquets.in';
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' },
    { '@type': 'ListItem', position: 2, name: 'All products', item: origin + '/all-products' },
    { '@type': 'ListItem', position: 3, name: product.title, item: origin + '/products/' + encodeURIComponent(product.id) },
  ] };
}
