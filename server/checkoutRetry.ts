import { createHash } from 'node:crypto';
import { checkoutIntent } from '../shared/checkoutRetry';

const hash = (value:string)=>createHash('sha256').update(value).digest('hex');

export function retryIdentity(key:string, order:any, account:string) {
  if(typeof key!=='string' || !/^[a-f0-9]{64}$/.test(key)) throw Error('INVALID_CHECKOUT_KEY');
  // Same unique orders.id on concurrent inserts. MongoDB rolls back the losing transaction.
  const hex=hash('order:'+key);
  const id='ord-'+[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20,32)].join('-');
  return {id, fingerprint:hash(JSON.stringify([key,account,checkoutIntent(order)])),token:hash('payment:'+key)};
}

export async function recoverCheckout(db:any, retry:ReturnType<typeof retryIdentity>|null) {
  if(!retry) return null;
  const saved=await db.collection('orders').findOne({id:retry.id},{projection:{
    _id:0,id:1,orderNumber:1,createdAt:1,updatedAt:1,status:1,items:1,subtotal:1,deliveryFee:1,
    codHandlingCharge:1,totalAmount:1,deliveryMode:1,couponCode:1,discountAmount:1,customer:1,
    'payment.method':1,'payment.paymentStatus':1,'payment.expiresAt':1,'payment.paidAt':1,
    checkoutFingerprint:1,paymentAccessHash:1
  }});
  if(!saved) return null;
  const {checkoutFingerprint,paymentAccessHash,...order}=saved;
  if(checkoutFingerprint!==retry.fingerprint) throw Error('CHECKOUT_CONFLICT');
  return {success:true,connected:true,order,...(paymentAccessHash===hash(retry.token)?{paymentToken:retry.token}:{})};
}
