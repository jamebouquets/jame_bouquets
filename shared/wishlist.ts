export const WISHLIST_LIMIT=100;
export function validWishlistId(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=160&&!/[\x00-\x1f<>]/.test(v);}
export function normalizeWishlist(v:unknown):string[]{return Array.isArray(v)?[...new Set(v.filter(validWishlistId))].slice(0,WISHLIST_LIMIT):[];}
