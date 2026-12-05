import test from 'node:test';
import assert from 'node:assert/strict';
import { stockStatus, isProductAvailable, canAdjustStock, isStockAdjustmentAmount } from '../shared/stockRules';

test('inventory labels match availability, including zero and manual disable', () => {
  assert.equal(stockStatus({ inStock: true, stockLeft: 0 }), 'Out of stock');
  assert.equal(stockStatus({ inStock: false, stockLeft: 5 }), 'Out of stock');
  assert.equal(stockStatus({ inStock: true }), 'Out of stock');
  assert.equal(stockStatus({ stockLeft: 1 }), 'Limited stock');
  assert.equal(stockStatus({ stockLeft: 2 }), 'Limited stock');
  assert.equal(stockStatus({ stockLeft: 3 }), 'In stock');
  assert.equal(isProductAvailable({ inStock: true, stockLeft: 0 }), false);
  assert.equal(isProductAvailable({ stockLeft: 2 }), true);
});
test('manual adjustment accepts positive whole numbers and never crosses zero', () => {
  assert.equal(canAdjustStock(5, 5, 'reduce'), true);
  assert.equal(canAdjustStock(5, 6, 'reduce'), false);
  assert.equal(canAdjustStock(0, 1, 'reduce'), false);
  assert.equal(canAdjustStock(0, 1, 'add'), true);
  assert.equal(canAdjustStock(undefined, 1, 'add'), false);
  assert.equal(canAdjustStock(Number.MAX_SAFE_INTEGER, 1, 'add'), false);
  for (const bad of [0, -1, 0.5, 100001, NaN, '2', null]) assert.equal(isStockAdjustmentAmount(bad), false);
});
