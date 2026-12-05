export type StockProduct = { inStock?: boolean; stockLeft?: number };
export type StockStatus = 'In stock' | 'Limited stock' | 'Out of stock';

export function stockStatus(product: StockProduct): StockStatus {
  const quantity = product.stockLeft;
  if (product.inStock === false || typeof quantity !== 'number' || !Number.isSafeInteger(quantity) || quantity <= 0) return 'Out of stock';
  return quantity < 3 ? 'Limited stock' : 'In stock';
}

export function isProductAvailable(product: StockProduct): boolean {
  return stockStatus(product) !== 'Out of stock';
}

export const MAX_STOCK_ADJUSTMENT = 100000;
export function isStockAdjustmentAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= MAX_STOCK_ADJUSTMENT;
}
export function canAdjustStock(stock: unknown, amount: unknown, direction: 'add' | 'reduce'): boolean {
  return typeof stock === 'number' && Number.isSafeInteger(stock) && stock >= 0 && isStockAdjustmentAmount(amount)
    && (direction === 'add' ? stock <= Number.MAX_SAFE_INTEGER - amount : stock >= amount);
}
