import crypto from 'node:crypto';
export const MAX_COUPON_BATCH=100;
export function normalizeCouponPrefix(value:unknown):string|null{
 const prefix=typeof value==='string'?value.trim().toUpperCase():'';
 return /^[A-Z0-9]{2,10}$/.test(prefix)?prefix:null;
}
export function generateCouponCode(prefix:string):string{
 if(normalizeCouponPrefix(prefix)!==prefix)throw Error('Invalid prefix');
 const random=crypto.randomBytes(9).toString('hex').toUpperCase();
 return prefix+'-'+random.slice(0,6)+'-'+random.slice(6,12)+'-'+random.slice(12,17);
}
export function uniqueCouponUnavailable(coupon:{singleUse?:boolean;redeemedAt?:string}):boolean{return coupon.singleUse===true&&Boolean(coupon.redeemedAt);}
