export function accountBanned(until:unknown,now=Date.now()){return until==='permanent'||(typeof until==='string'&&Date.parse(until)>now);}
export function canCancelOrder(order:any){return ['Order Placed','Pending'].includes(order?.status)&&!order?.courierShipment;}
export function canDeleteOrder(order:any){return order?.status==='Cancelled'&&!order?.courierShipment&&!order?.refundPending&&['Awaiting Confirmation','Pending on Delivery','Not Required','Refunded'].includes(order?.payment?.paymentStatus);}
