export const ORDER_MAIL_EVENTS=['confirmed','shipped','delivered','cancelled','delivery_failed','refund_completed'] as const;
export type OrderMailEvent=typeof ORDER_MAIL_EVENTS[number];
export const ORDER_MAIL_LABELS:Record<OrderMailEvent,string>={confirmed:'Order confirmation',shipped:'Order shipped',delivered:'Order delivered',cancelled:'Order cancelled',delivery_failed:'Delivery failed',refund_completed:'Refund completed'};
export type OrderMailState={state:'sending'|'sent'|'failed'|'uncertain'|'skipped';attemptedAt?:string;sentAt?:string};
export function statusMailEvent(order:any,status:string):OrderMailEvent|undefined{
 if(order.status===status)return undefined;
 if(status==='Confirmed'&&(order.orderType!=='Custom'||order.payment?.paymentStatus==='Verified'))return 'confirmed';
 if(status==='Shipped')return 'shipped';
 if(status==='Delivered')return 'delivered';
 if(status==='Cancelled')return 'cancelled';
 if(status==='Delivery Attempted'||status==='Undeliverable')return 'delivery_failed';
}
export function carrierMailEvents(order:any,code:string,nextStatus?:string):OrderMailEvent[]{
 if(order?.courierShipment?.environment!=='production')return [];
 const events:OrderMailEvent[]=[];
 if(['picked','received_from_client_warehouse'].includes(code)&&!order.shippedAt)events.push('shipped');
 if(code==='delivered'&&order.status!=='Delivered')events.push('delivered');
 if(code==='nc'||code==='lost'||code==='rto_d'||code==='rts_d')events.push('delivery_failed');
 if(nextStatus==='Cancelled'&&order.status!=='Cancelled')events.push('cancelled');
 return events;
}
export function orderMailAdd(...events:(OrderMailEvent|undefined)[]){
 const valid=events.filter((e):e is OrderMailEvent=>!!e);
 return valid.length?{$addToSet:{orderMailEvents:{$each:valid}}}:{};
}
