export const categoryLabel = (name: string) => name.replace(/pipe\s*cleaner/gi, 'Pipe Cleaner');
export function populatedCategories(names: string[], products: {category: string}[]) {
  const present = new Set(products.map(product => product.category.toLowerCase()));
  return names.filter(name => present.has(name.toLowerCase()));
}
