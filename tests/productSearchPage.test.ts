import test from 'node:test';
import assert from 'node:assert/strict';
import {renderProductSeoPage,productSitemapEntry} from '../server/productSearchPage';
import {describeProduct} from '../shared/productSeo';
const product={id:'sunflower & ribbon',title:'Sunflower keychain',description:'Handmade ribbon gift',category:'Keychains',price:99,flowerCount:1,imageUrl:'https://res.cloudinary.com/demo/image/upload/flower.jpg?a=1&b=2',inStock:true,stockLeft:3};
test('canonical and schema available before JavaScript runs',()=>{const html=renderProductSeoPage('<html><head><title>Shop</title><meta name="description" content="shop"></head><body><noscript><style>#jb-boot-splash{display:none}</style>Shop</noscript></body></html>',product);assert.ok(html.includes('https://jamebouquets.in/products/sunflower%20%26%20ribbon'));assert.ok(html.includes('"@type":"Product"'));assert.ok(html.includes('Sunflower keychain'));assert.ok(html.includes('₹99'));assert.ok(html.includes('BreadcrumbList'));});
test('sitemap escapes image query and omits invalid lastmod',()=>{const s=productSitemapEntry({...product,updatedAt:'invalid'});assert.ok(s.includes('&amp;b=2'));assert.ok(!s.includes('<lastmod>'));});
test('stock status follows checkout stock rules',()=>{const p=describeProduct({...product,stockLeft:0},'https://jamebouquets.in/products/sunflower');assert.equal(p.offers?.availability,'https://schema.org/OutOfStock');});
