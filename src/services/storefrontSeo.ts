import { productSearchTitle, productSearchDescription, productImageAlt, productBreadcrumbs } from '../../shared/productSeo';
import { hasProductSizes, normalizeProductSizes } from '../../shared/productSizes';
import type { RibbonBouquet } from '../types';

const siteUrl = 'https://jamebouquets.in';
const catalogueTitle = 'Shop Ribbon Bouquets & Handmade Gifts | Jame Bouquets';
const catalogueDescription = 'Browse the Jame Bouquets catalogue for handmade ribbon flower bouquets, keepsakes and gifts for anniversaries and couples.';

function setMeta(attribute: 'name' | 'property', key: string, value: string) {
  const element = document.head.querySelector(`meta[${attribute}="${key}"]`) ?? document.createElement('meta');
  element.setAttribute(attribute, key);
  element.setAttribute('content', value);
  if (!element.isConnected) document.head.append(element);
}

export function describeProduct(product: RibbonBouquet, url: string, rating?: { average: number; count: number }) {
  const sizes = hasProductSizes(product) ? normalizeProductSizes(product).filter(size => size.available) : [];
  const prices = (sizes.length ? sizes.map(size => size.price) : [product.price]).filter(price => Number.isFinite(price) && price > 0);
  const availability = 'https://schema.org/' + (product.inStock && product.stockLeft !== 0 ? 'InStock' : 'OutOfStock');
  const seller = { '@type': 'Organization', '@id': siteUrl + '/#organization', name: 'Jame Bouquets' };
  const offer = (price: number) => ({ '@type': 'Offer', priceCurrency: 'INR', price, url, availability, seller, itemCondition: 'https://schema.org/NewCondition' });
  const validRating = rating && Number.isInteger(rating.count) && rating.count > 0 && Number.isFinite(rating.average) && rating.average >= 1 && rating.average <= 5;
  return {
    '@context': 'https://schema.org', '@type': 'Product',
    name: product.title, description: product.description, sku: product.id, category: product.category,
    image: [...new Set([product.imageUrl, ...sizes.flatMap(size => size.images || [])].filter(Boolean))],
    brand: { '@type': 'Brand', name: 'Jame Bouquets' }, url,
    ...(validRating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating.average, reviewCount: rating.count, bestRating: 5, worstRating: 1 } } : {}),
    offers: prices.length > 1 ? { '@type': 'AggregateOffer', priceCurrency: 'INR', lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length, availability, offers: prices.map(offer) } : prices.length === 1 ? offer(prices[0]) : undefined,
  };
}

export function updateStorefrontSeo(options: {
  home: { title: string; description: string };
  allProducts: boolean;
  productId: string | null;
  product?: RibbonBouquet;
  privatePage: boolean;
  logoUrl?: string;
  missingProduct?: boolean;
  reviewSummary?: { average: number; count: number };
}) {
  const { home, allProducts, productId, product, privatePage, missingProduct } = options;
  const brandData = document.getElementById('storefront-brand-data');
  if (privatePage || productId || allProducts) brandData?.remove();
  else {
    const logo = options.logoUrl && /^https:\/\//i.test(options.logoUrl) ? options.logoUrl : `${siteUrl}/favicon.png`;
    const brand = brandData ?? document.createElement('script');
    brand.id = 'storefront-brand-data';
    brand.setAttribute('type', 'application/ld+json');
    brand.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
      { '@type': 'OnlineStore', '@id': `${siteUrl}/#organization`, name: 'Jame Bouquets', url: `${siteUrl}/`, logo, description: home.description, sameAs: ['https://www.instagram.com/jamebouquets'] },
      { '@type': 'WebSite', '@id': `${siteUrl}/#website`, name: 'Jame Bouquets', url: `${siteUrl}/`, publisher: { '@id': `${siteUrl}/#organization` }, inLanguage: 'en-IN' },
    ] });
    if (!brand.isConnected) document.head.append(brand);
  }
  const pageUrl = siteUrl + (productId ? `/products/${encodeURIComponent(productId)}` : allProducts ? '/all-products' : '/');
  const title = productId ? (product ? productSearchTitle(product) : 'Product | Jame Bouquets') : allProducts ? catalogueTitle : home.title;
  const description = productId ? (product ? productSearchDescription(product) : home.description) : allProducts ? catalogueDescription : home.description;
  const image = product?.imageUrl || `${siteUrl}/social-preview.svg`;

  document.title = title;
  setMeta('name', 'description', description);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', pageUrl);
  setMeta('property', 'og:type', product ? 'product' : 'website');
  setMeta('property', 'og:site_name', 'Jame Bouquets');
  setMeta('property', 'og:image', image);
  setMeta('property', 'og:image:alt', product ? productImageAlt(product) : 'Jame Bouquets handmade ribbon bouquets and keepsakes');
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'twitter:image', image);

  const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]') ?? document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = pageUrl;
  if (privatePage || missingProduct || (productId && !product)) canonical.remove();
  else if (!canonical.isConnected) document.head.append(canonical);

  if (privatePage || missingProduct) setMeta('name', 'robots', 'noindex');
  else document.head.querySelector('meta[name="robots"]')?.remove();

  const breadcrumbs = document.getElementById('storefront-breadcrumb-data');
  if (!product || privatePage || missingProduct) breadcrumbs?.remove();
  else {
    const crumb = breadcrumbs ?? document.createElement('script');
    crumb.id = 'storefront-breadcrumb-data';
    crumb.setAttribute('type', 'application/ld+json');
    crumb.textContent = JSON.stringify(productBreadcrumbs(product));
    if (!crumb.isConnected) document.head.append(crumb);
  }
  const data = document.getElementById('storefront-product-data');
  if (!product || privatePage) {
    data?.remove();
    return;
  }

  const script = data ?? document.createElement('script');
  script.id = 'storefront-product-data';
  script.setAttribute('type', 'application/ld+json');
  script.textContent = JSON.stringify(describeProduct(product, pageUrl, options.reviewSummary));
  if (!script.isConnected) document.head.append(script);
}
