// Stock is initialized once. All later quantity changes belong to inventory transactions.
export function productWrite(bouquet:Record<string,any>,updatedAt:string) {
  const {stockLeft,inStock,_id,deliveryCost,...fields}=bouquet;
  return {
    $set:{...fields,updatedAt},
    $setOnInsert:{stockLeft,inStock:inStock!==false},
    $unset:{deliveryCost:'' as const}
  };
}
