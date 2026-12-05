export function accountBanned(until:unknown,now=Date.now()){return until==='permanent'||(typeof until==='string'&&Date.parse(until)>now);}
export function canCancelOrder(order:any){return ['Order Placed','Pending'].includes(order?.status)&&!order?.courierShipment;}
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
export function orderStatusLabel(status:string){return status==='Pending'?'In Preparation':status==='Confirmed'?'Order Confirmed':status==='Ready for Ship'?'Ready to Ship':status;}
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
export function canRequestRefund(order:any){return order?.status==='Delivered'&&!order.refundRequest&&!order.exchangeRequest&&!order.returnRequest&&order.payment?.paymentStatus!=='Refunded';}
export function refundDeadline(requestedAt:string){return new Date(Date.parse(requestedAt)+48*3600000).toISOString();}
export function refundTotal(order:any){return Math.round(Number(order.totalAmount)*100)/100;}
