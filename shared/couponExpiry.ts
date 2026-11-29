export const MAX_EXPIRY_EDITS=100;
export function validCouponExpiry(value:unknown,today:string):value is string{
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value&&value>=today;
}
export function normalizeExpiryEdits(value:unknown,today:string):{id:string;expiresAt:string}[]|null{
 if(!Array.isArray(value)||!value.length||value.length>MAX_EXPIRY_EDITS)return null;
 const seen=new Set<string>();
 const result:{id:string;expiresAt:string}[]=[];
 for(const item of value){
  if(!item||typeof item.id!=='string'||!/^coupon-[A-Za-z0-9-]{1,100}$/.test(item.id)||seen.has(item.id)||!validCouponExpiry(item.expiresAt,today))return null;
  seen.add(item.id);result.push({id:item.id,expiresAt:item.expiresAt});
 }
 return result;
}
