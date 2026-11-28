import test from 'node:test';
import assert from 'node:assert/strict';
import { productSearchTitle, productSearchDescription, sanitizeProductSeo, productImageAlt, productBreadcrumbs } from '../shared/productSeo';
test('product SEO defaults preserve original name and add brand', () => {
 const product = { title: 'Paradise Red Bouquet', category: 'Ribbon Bouquets', description: 'Red handmade ribbon flowers.' };
 assert.equal(productSearchTitle(product), 'Paradise Red Ribbon Flower Bouquet | Jame Bouquets');
 assert.equal(productSearchTitle({title:'Cherry Keychain',category:'Pipecleaner Keychains'}), 'Cherry Pipe Cleaner Keychain | Jame Bouquets');
 assert.match(productSearchTitle(product), /Ribbon Flower/);
 assert.match(productSearchTitle(product), /\| Jame Bouquets$/);
 assert.equal(productSearchDescription(product), product.description);
 assert.equal(productImageAlt(product, 'Large', 1), 'Paradise Red Bouquet, Large, Photo 2');
});
test('SEO overrides are optional, bounded and sanitized', () => {
 assert.equal(productSearchTitle({ title: 'Original', seoTitle: 'Cherry Keychain | Jame Bouquets' }), 'Cherry Keychain | Jame Bouquets');
 assert.equal(sanitizeProductSeo({seoTitle:'<b>Cherry</b>', seoDescription:'a'.repeat(200), imageAlt: 12}).seoTitle,'Cherry');
 assert.equal(sanitizeProductSeo({seoDescription:'a'.repeat(200)}).seoDescription.length,160);
 assert.equal(productBreadcrumbs({id:'a/b',title:'Cherry'}).itemListElement[2].item,'https://jamebouquets.in/products/a%2Fb');
});
