export type RefundPayoutInput={method:'UPI'|'Bank transfer';holder:string;upiId?:string;accountNumber?:string;confirmAccountNumber?:string;ifsc?:string;confirmed:boolean};
export type RefundPayout=Omit<RefundPayoutInput,'confirmed'|'confirmAccountNumber'>;
export function normalizeRefundPayout(raw:any):RefundPayout|null{
 if(!raw||raw.confirmed!==true||typeof raw.holder!=='string')return null;
 const holder=raw.holder.trim();if(holder.length<2||holder.length>100||/[\x00-\x1f<>]/.test(holder))return null;
 if(raw.method==='UPI'){const upiId=typeof raw.upiId==='string'?raw.upiId.trim():'';if(upiId.length>100||!/^[a-zA-Z0-9._+-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(upiId))return null;return {method:'UPI',holder,upiId};}
 if(raw.method==='Bank transfer'){const accountNumber=typeof raw.accountNumber==='string'?raw.accountNumber.trim():'';const ifsc=typeof raw.ifsc==='string'?raw.ifsc.trim().toUpperCase():'';if(!/^\d{6,18}$/.test(accountNumber)||(typeof raw.confirmAccountNumber!=='string'||accountNumber!==raw.confirmAccountNumber.trim())||!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc))return null;return {method:'Bank transfer',holder,accountNumber,ifsc};}
 return null;
}
export function payoutEditable(order:any){const c=order?.refundRequest||order?.delayedCancellation;if(!c||order.payment?.paymentStatus==='Refunded'||['Refund Initiated','Refund Completed','Cancelled - No Payment','Claim Rejected','Cancellation Rejected'].includes(c.status))return false;return order.payment?.paymentStatus==='Verified'||(order.status==='Delivered'&&order.payment?.method==='COD'&&order.payment?.paymentStatus==='Pending on Delivery');}
export function payoutMask(p:RefundPayout){return p.method==='UPI'?'••••@'+p.upiId!.split('@')[1]:'••••'+p.accountNumber!.slice(-4);}
export function validateRefundCompletion(raw:any,amount:number,method:string,now=Date.now()){const at=typeof raw?.transferredAt==='string'?Date.parse(raw.transferredAt):NaN;return raw?.recipientVerified===true&&raw.method===method&&typeof raw.amount==='number'&&Number.isFinite(raw.amount)&&raw.amount===amount&&typeof raw.transactionRef==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ./_-]{3,99}$/.test(raw.transactionRef.trim())&&Number.isFinite(at)&&at<=now+60000?new Date(at).toISOString():null;}
