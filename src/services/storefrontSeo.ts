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

function describeProduct(product: RibbonBouquet, url: string) {
  const offers = hasProductSizes(product)
    ? normalizeProductSizes(product).filter(size => size.available).map(size => size.price)
    : [product.price];
  const listedOffers = offers.filter(price => Number.isFinite(price) && price > 0);
  const inStock = product.inStock && product.stockLeft !== 0;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    image: [...new Set([product.imageUrl, ...normalizeProductSizes(product).filter(size => size.available).flatMap(size => size.images || [])].filter(Boolean))],
    sku: product.id,
    brand: { '@type': 'Brand', name: 'Jame Bouquets' },
    url,
    offers: listedOffers.length > 1
      ? {
          '@type': 'AggregateOffer',
          priceCurrency: 'INR',
          lowPrice: Math.min(...listedOffers),
          highPrice: Math.max(...listedOffers),
          offerCount: listedOffers.length,
        }
      : listedOffers.length === 1 ? {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: listedOffers[0],
          url,
          availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
        } : undefined,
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
  script.textContent = JSON.stringify(describeProduct(product, pageUrl));
  if (!script.isConnected) document.head.append(script);
}
