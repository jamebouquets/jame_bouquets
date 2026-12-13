export function accountBanned(until:unknown,now=Date.now()){return until==='permanent'||(typeof until==='string'&&Date.parse(until)>now);}
export function canCancelOrder(order:any){return paymentReviewDue(order)===null&&PREPARATION_STATUSES.includes(order?.status)&&!order?.courierShipment&&!order?.shippedAt&&!order?.refundRequest&&!order?.delayedCancellation;}
export function canDeleteOrder(order:any){return order?.status==='Cancelled'&&!order?.courierShipment&&!order?.refundPending&&['Awaiting Confirmation','Pending on Delivery','Not Required','Refunded'].includes(order?.payment?.paymentStatus);}

export const FULFILMENT_STATUSES=['Order Placed','Confirmed','Pending','In Preparation','Ready for Ship','Shipped','In Transit','Out for Delivery','Delivered','Delivery Delayed','Delivery Attempted','Undeliverable','Returning to Origin (RTO)','Cancelled'] as const;
export type FulfilmentStatus=typeof FULFILMENT_STATUSES[number];
export const EXCHANGE_STATUSES=['Exchange Requested','Exchange Under Review','Exchange Approved','Exchange Rejected','Pickup Scheduled','Pickup Completed','Replacement in Preparation','Replacement Ready to Ship','Replacement Shipped','Replacement in Transit','Replacement Out for Delivery','Exchange Completed'] as const;
export type ExchangeStatus=typeof EXCHANGE_STATUSES[number];
export const PAYMENT_PROGRESS=['Payment Pending','Payment Failed','Refund Initiated','Refunded'] as const;
export type PaymentProgress=typeof PAYMENT_PROGRESS[number];
export const PREPARATION_STATUSES=['Order Placed','Pending','Confirmed','In Preparation'];
export const SHIPPING_STATUSES=['Shipped','In Transit','Out for Delivery','Delivery Delayed','Delivery Attempted','Undeliverable','Returning to Origin (RTO)','Delivered'];
export function canRequestExchange(order:any,now=Date.now()){const at=Date.parse(order?.deliveredAt||'');return order?.status==='Delivered'&&!order.exchangeRequest&&!order.returnRequest&&Number.isFinite(at)&&at<=now&&now-at<=30*3600000;}
export function orderStatusLabel(status:string){return status==='Pending'?'Pending':status==='Confirmed'?'Order Confirmed':status==='Ready for Ship'?'Ready to Ship':status;}
export function carrierOrderStatus(code:string):FulfilmentStatus|undefined{
  if(['picked','received_from_client_warehouse'].includes(code))return 'Shipped';
  if(['recd_at_rev_hub','recd_at_fwd_hub','recd_at_fwd_dc','assigned_for_delivery','pending_inscan'].includes(code))return 'In Transit';
  if(code==='ofd')return 'Out for Delivery';
  if(code==='delivered')return 'Delivered';
  if(['cid','on_hold','ewb_on_hold','seller_initiated_delay','pickup_on_hold','na','pickup_not_attempted','reopen_ndr'].includes(code))return 'Delivery Delayed';
  if(['nc','seller_not_contactable'].includes(code))return 'Delivery Attempted';
  if(['rto','rts','rts_in_process','rto_nd','rts_nd'].includes(code))return 'Returning to Origin (RTO)';
  if(['lost','rto_d','rts_d'].includes(code))return 'Undeliverable';
  if(code==='cancelled_by_customer')return 'Cancelled';
}

export const REFUND_STATUSES=['Refund Requested','Under Verification','Refund Approved','Claim Rejected','Reverse Pickup Requested','Return Picked Up','Return in Transit','Return Received','Refund Initiated','Refund Completed','Pickup Failed','Refund Failed'] as const;
export type RefundStatus=typeof REFUND_STATUSES[number];
export const REFUND_NEXT:Record<RefundStatus,readonly RefundStatus[]>={'Refund Requested':['Under Verification','Refund Approved','Claim Rejected'],'Under Verification':['Refund Approved','Claim Rejected'],'Refund Approved':['Reverse Pickup Requested'],'Claim Rejected':['Under Verification'],'Reverse Pickup Requested':['Return Picked Up','Pickup Failed'],'Pickup Failed':['Reverse Pickup Requested','Return Picked Up'],'Return Picked Up':['Return in Transit','Return Received','Refund Initiated'],'Return in Transit':['Return Received','Refund Initiated'],'Return Received':['Refund Initiated'],'Refund Initiated':['Refund Completed','Refund Failed'],'Refund Failed':['Refund Initiated'],'Refund Completed':[]};
export function canRequestRefund(order:any){return order?.status==='Delivered'&&!order.refundRequest&&!order.exchangeRequest&&!order.returnRequest&&!delayedCancellationOpen(order)&&order.payment?.paymentStatus!=='Refunded';}
export function refundDeadline(requestedAt:string){return new Date(Date.parse(requestedAt)+48*3600000).toISOString();}
// The current terms cover the full discounted payment, including fees.
// Preserve older verified orders without a breakdown, but never guess across inconsistent totals.
export function refundTotal(order:any){
  const total=order.totalAmount;
  if(typeof total!=='number'||!Number.isFinite(total)||total<=0)return NaN;
  if(order.subtotal!=null){
    const {subtotal,discountAmount=0,deliveryFee=0,codHandlingCharge=0,platformFee=0}=order;
    if(![subtotal,discountAmount,deliveryFee,codHandlingCharge,platformFee].every(n=>Number.isFinite(n)&&n>=0))return NaN;
    const expected=Math.max(0,subtotal-discountAmount)+deliveryFee+codHandlingCharge+platformFee;
    if(Math.round(expected*100)!==Math.round(total*100))return NaN;
  }
  return Math.round(total*100)/100;
}

export const DELAYED_ORDER_STATUSES=['Shipped','In Transit','Out for Delivery','Delivery Delayed','Delivery Attempted','Undeliverable','Returning to Origin (RTO)'] as const;
export const DELAYED_CANCEL_STATUSES=['Cancellation Requested','Under Review','Cancellation Approved','Cancellation Rejected','Return to Origin Requested','Return in Transit','Return Received','Parcel Lost','Refund Initiated','Refund Completed','Cancelled - No Payment','Refund Failed'] as const;
export type DelayedCancelStatus=typeof DELAYED_CANCEL_STATUSES[number];
export const DELAYED_CANCEL_NEXT:Record<DelayedCancelStatus,readonly DelayedCancelStatus[]>={'Cancellation Requested':['Under Review','Cancellation Approved','Cancellation Rejected'],'Under Review':['Cancellation Approved','Cancellation Rejected'],'Cancellation Approved':['Return to Origin Requested','Return in Transit','Return Received','Parcel Lost','Cancellation Rejected'],'Cancellation Rejected':[],'Return to Origin Requested':['Return in Transit','Return Received','Parcel Lost','Cancellation Rejected'],'Return in Transit':['Return Received','Parcel Lost','Cancellation Rejected'],'Return Received':['Refund Initiated','Cancelled - No Payment'],'Parcel Lost':['Refund Initiated','Cancelled - No Payment'],'Refund Initiated':['Refund Completed','Refund Failed'],'Refund Failed':['Refund Initiated'],'Refund Completed':[],'Cancelled - No Payment':[]};
export function dispatchTime(order:any){const times=[order?.shippedAt,...(Array.isArray(order?.courierShipment?.trackingHistory)?order.courierShipment.trackingHistory.filter((e:any)=>['picked','received_from_client_warehouse'].includes(e.code)).map((e:any)=>e.at):[])].map(x=>Date.parse(x||'')).filter(Number.isFinite);return times.length?Math.min(...times):null;}
export function canRequestDelayedCancellation(order:any,now=Date.now()){const at=dispatchTime(order);return DELAYED_ORDER_STATUSES.some(s=>s===order?.status)&&!order.delayedCancellation&&!order.refundRequest&&!order.exchangeRequest&&!order.returnRequest&&order.courierShipment?.trackingCode!=='lost'&&at!==null&&at<=now&&now-at>16*86400000;}
export function delayedCancellationOpen(order:any){return !!order?.delayedCancellation&&!['Cancellation Rejected','Refund Completed','Cancelled - No Payment'].includes(order.delayedCancellation.status);}

export const NDR_HOLD_CODES=['cid','nc','na','on_hold'] as const;
export function ndrFailureEvents(order:any){const s=order?.courierShipment;if(!s)return [];const events=[...(Array.isArray(s.trackingHistory)?s.trackingHistory:[]),{code:s.trackingCode,at:s.trackingEventAt}];const byTime=new Map<string,{code:string;at:string}>();for(const e of events){if(!NDR_HOLD_CODES.some(c=>c===e?.code)||!Number.isFinite(Date.parse(e?.at||'')))continue;const at=new Date(e.at).toISOString();byTime.set(at,{code:e.code,at});}return [...byTime.values()].sort((a,b)=>a.at.localeCompare(b.at));}
export function canReattemptDelivery(order:any){const s=order?.courierShipment;return !!s&&s.provider==='shadowfax'&&!!s.waybill&&NDR_HOLD_CODES.some(c=>c===s.trackingCode)&&['Delivery Delayed','Delivery Attempted'].includes(order.status)&&!order.deliveryFailure&&!order.delayedCancellation&&!order.refundRequest&&ndrFailureEvents(order).length>0;}
export function secondDeliveryFailure(order:any){const f=order?.deliveryFailure;if(!f||f.state!=='reattempt_requested'||!f.reattemptAt)return null;const after=Date.parse(f.reattemptAt);const history=Array.isArray(order.courierShipment?.trackingHistory)?order.courierShipment.trackingHistory:[];return ndrFailureEvents(order).find(e=>['nc','cid'].includes(e.code)&&Date.parse(e.at)>after&&e.at!==f.firstEventAt&&history.some((h:any)=>h.code==='ofd'&&Date.parse(h.at)>after&&Date.parse(h.at)<Date.parse(e.at)))||null;}
export function canResolveFailedDelivery(order:any){return ['Delivery Attempted','Delivery Delayed','Returning to Origin (RTO)','Undeliverable'].includes(order?.status)&&!order.delayedCancellation&&!order.refundRequest&&order.courierShipment?.trackingCode!=='lost'&&!!secondDeliveryFailure(order);}

export function lossResolutionPatch(order:any,eventAt:string,now=new Date().toISOString()){
 const at=Date.parse(eventAt),recorded=Date.parse(now),s=order?.courierShipment,prior=order?.delayedCancellation;
 if(!s||s.provider!=='shadowfax'||!s.waybill||!Number.isFinite(at)||!Number.isFinite(recorded)||at>recorded+600000||['Delivered','Cancelled'].includes(order.status)||order.payment?.paymentStatus==='Refunded'||order.refundRequest||order.exchangeRequest||order.returnRequest||prior?.lostAt||prior&&!['Cancellation Requested','Under Review','Cancellation Approved','Cancellation Rejected','Return to Origin Requested','Return in Transit'].includes(prior.status))return null;
 const lostAt=new Date(Math.min(at,recorded)).toISOString(),dispatch=dispatchTime(order),paid=order.payment?.paymentStatus==='Verified',unpaidCod=order.payment?.method==='COD'&&order.payment?.paymentStatus==='Pending on Delivery',amount=refundTotal(order),validPaid=paid&&Number.isFinite(amount)&&amount>0;
 const claim={...prior,kind:'lost_parcel',...(prior?{previousKind:prior.kind||'delay'}:{}),status:unpaidCod?'Cancelled - No Payment':'Parcel Lost',requestedAt:prior?.requestedAt||now,reviewDueAt:prior?.reviewDueAt||refundDeadline(now),shippedAt:dispatch!==null&&dispatch<=at?new Date(dispatch).toISOString():undefined,reason:'Carrier confirmed shipment loss',decisionReason:'Shadowfax confirmed that the shipment was lost. No return is required.',rtoReference:s.waybill,lostAt,refundDueAt:unpaidCod?undefined:refundDeadline(lostAt),updatedAt:now,amount:unpaidCod?0:validPaid?amount:undefined,paymentReviewRequired:!unpaidCod&&!validPaid};
 // Do not persist undefined properties in MongoDB.
 const clean=Object.fromEntries(Object.entries(claim).filter(([,v])=>v!==undefined));
 return {delayedCancellation:clean,refundPending:!unpaidCod,status:unpaidCod?'Cancelled':'Undeliverable',...(unpaidCod?{cancelledAt:now,cancelledBy:'admin',cancellationReason:'Carrier confirmed parcel loss'}:{})};
}

export function refundNext(claim:any):readonly RefundStatus[]{if(claim?.kind==='pre_dispatch'){if(claim.status==='Refund Approved')return ['Refund Initiated'];if(claim.status==='Refund Initiated')return ['Refund Completed','Refund Failed'];if(claim.status==='Refund Failed')return ['Refund Initiated'];return [];}return REFUND_NEXT[claim?.status as RefundStatus]||[];}

// Presentation only: the ordinary 48-hour reporting window does not remove statutory remedies.
export function withinRefundReportingWindow(order:any,now=Date.now()){const at=Date.parse(order?.deliveredAt||'');return Number.isFinite(at)&&at<=now&&now-at<=48*3600000;}

// Test deletion is explicitly attested by the owner, with no real shipment or money owed.
export function canPermanentlyDeleteOrder(order:any,testOnly=false){
 if(!order)return false;
 if(paymentReviewDue(order)!==null)return false;
 if(testOnly)return !order.courierShipment&&!order.shippedAt&&!order.deliveredAt&&[...PREPARATION_STATUSES,'Cancelled','Ready for Ship'].includes(order.status);
 const noShipment=!order.courierShipment&&!order.shippedAt&&!order.deliveredAt;
 if(!noShipment||order.refundPending||order.payment?.submittedAt&&order.payment?.paymentStatus!=='Refunded')return false;
 if(order.status==='Cancelled')return ['Awaiting Payment','Awaiting Confirmation','Pending on Delivery','Not Required','Refunded','Awaiting Quote'].includes(order.payment?.paymentStatus);
 return PREPARATION_STATUSES.includes(order.status)&&!order.refundRequest&&!order.delayedCancellation&&['Awaiting Payment','Awaiting Confirmation','Pending on Delivery','Not Required','Awaiting Quote'].includes(order.payment?.paymentStatus);
}
export function orderSequenceKey(number:unknown){const m=String(number||'').match(/^O-(\d{6})#(\d+|G)-(\d+)$/);return m?{key:m[2]==='G'?'O-'+m[1]+'#G-':'customer-orders:'+m[2],pattern:m[2]==='G'?'^O-'+m[1]+'#G-[0-9]+$':'^O-[0-9]{6}#'+m[2]+'-[0-9]+$',sequence:Number(m[3])}:null;}
export function highestOrderSequence(orders:{orderNumber?:unknown}[]){return orders.reduce((max,o)=>Math.max(max,orderSequenceKey(o.orderNumber)?.sequence||0),0);}

// Review time is independent of the customer's original payment window.
export function paymentReviewDue(order:any) {
  const p=order?.payment;
  if(order?.status==='Cancelled'||p?.method!=='PREPAID'||p?.paymentStatus!=='Awaiting Payment'||!p.submittedAt)return null;
  const submitted=Date.parse(p.submittedAt);
  return Number.isFinite(submitted)?submitted+24*3600000:0;
}

const manualSteps:Partial<Record<FulfilmentStatus,readonly FulfilmentStatus[]>>={
  'Order Placed':['Pending'],
  Pending:['Confirmed'],
  Confirmed:['In Preparation'],
  'In Preparation':['Ready for Ship'],
  'Ready for Ship':['Shipped'],
  Shipped:['In Transit','Delivery Delayed'],
  'In Transit':['Out for Delivery','Delivery Delayed','Returning to Origin (RTO)'],
  'Out for Delivery':['Delivered','Delivery Attempted','Delivery Delayed'],
  'Delivery Attempted':['Out for Delivery','Undeliverable','Delivery Delayed'],
  'Delivery Delayed':['In Transit','Out for Delivery'],
  Undeliverable:['Returning to Origin (RTO)']
};

// Carrier events and verified payment/quote operations use their own transition handlers.
export function canSetManualStatus(order:any,next:string):boolean {
  if(!order||order.status===next||order.courierShipment?.trackingCode==='lost')return false;
  if(next==='Cancelled')return canCancelOrder(order);
  if(order.courierShipment && (!order.courierShipment.waybill || order.courierShipment.state!=='pickup_requested'))return false;
  if(order.payment?.method!=='COD' && order.payment?.paymentStatus!=='Verified')return false;
  if(order.orderType==='Custom' && order.status==='Order Placed')
    return next==='In Preparation'||next==='Ready for Ship';
  return manualSteps[order.status as FulfilmentStatus]?.includes(next as FulfilmentStatus)??false;
}

export function matchesApprovedRefund(order:any,amount:unknown){
  return order.payment?.paymentStatus==='Verified' && typeof amount==='number' && amount>0 && amount===refundTotal(order);
}
