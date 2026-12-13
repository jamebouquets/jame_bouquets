import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentHoursFor, extensionHoursLeft, validPaymentHours} from '../shared/paymentWindow';
import {categoryLabel, populatedCategories} from '../shared/storefrontCategories';
import {discountPercent} from '../shared/productSizes';
import {hasCustomQuoteConsent, orderConsentInput, recordOrderConsent} from '../shared/orderConsent';
import {warmCatalogue, initialCatalogue} from '../src/services/catalogueRequest';

test('payment windows are whole hours from 48 to 72', () => {
  for (const n of [48,60,72]) assert.equal(paymentHoursFor(n), n);
  for (const n of [undefined,24,47,60.5,73,720]) {
    assert.equal(validPaymentHours(n), false);
    assert.equal(paymentHoursFor(n), 72);
  }
});

test('extensions cannot stack beyond the original deadline limit or reopen expired orders', () => {
  const at = (h: number) => new Date(h * 3600000).toISOString();
  assert.equal(extensionHoursLeft(at(0),at(48),1),24);
  assert.equal(extensionHoursLeft(at(0),at(71),1),1);
  assert.equal(extensionHoursLeft(at(0),at(72),1),0);
  assert.equal(extensionHoursLeft(at(0),at(48),Date.parse(at(48))),0);
  assert.equal(extensionHoursLeft('invalid',at(48),1),0);
});

test('policy update preserves accepted custom quotes and checks new consent', () => {
  const quoteConsent={version:'2026-12-07-v1',quoteRevision:'v1',amount:120};
  assert.ok(hasCustomQuoteConsent({customDetails:{finalPrice:120,finalPriceSetAt:'v1',quoteConsent},totalAmount:120}));
  assert.ok(recordOrderConsent(orderConsentInput(true,true)));
});

test('category display preserves configured keys and order while omitting empty categories', () => {
  const names=['Ribbon','Gift Combos','Pipecleaner Keychains'];
  const result=populatedCategories(names,[{category:'Pipecleaner Keychains'},{category:'ribbon'}]);
  assert.deepEqual(result,['Ribbon','Pipecleaner Keychains']);
  assert.equal(categoryLabel(result[1]),'Pipe Cleaner Keychains');
  assert.equal(names.length,3);
});

test('sub-rupee reduction rounds to no advertised percentage', () => {
  assert.equal(discountPercent(799,799.99),0);
  assert.equal(discountPercent(899,999),10);
});

test('early catalogue load shares a request and allows later refreshes', async t => {
  const request=t.mock.method(globalThis,'fetch',async()=>Response.json({connected:true}));
  warmCatalogue();
  const results=await Promise.all([initialCatalogue(),initialCatalogue()]);
  for(const result of results) assert.deepEqual(await result.json(),{connected:true});
  assert.equal(request.mock.callCount(),1);
  await initialCatalogue();
  assert.equal(request.mock.callCount(),2);
});
