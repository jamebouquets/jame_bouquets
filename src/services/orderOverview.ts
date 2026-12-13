import type {Order,OrderStatus} from '../types';
import {paymentReviewDue,PREPARATION_STATUSES} from '../../shared/accountOrderRules';

export const queues={
 all:'All orders', priced:'Priced orders', pending:'New & pending', prepare:'To prepare',
 preparing:'In preparation', ship:'Ready to ship', quotes:'Quotes needed',
 reviews:'Payment reviews', unpaid:'Awaiting prepayment', issues:'Delivery issues',
 refunds:'Refunds to review', custom:'Custom orders'
};
export type Queue=keyof typeof queues;
export type Selection={queue?:Queue;from?:string;to?:string;status?:OrderStatus};
export const money=(n:number)=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});

// India has a fixed UTC offset. Use ISO date keys regardless of the device locale.
export function indiaDay(value:string|number){
 const ms=typeof value==='string'?Date.parse(value):value;
 return Number.isFinite(ms)?new Date(ms+330*60000).toISOString().slice(0,10):'';
}
export function monthBounds(key:string,offset=0){
 const [year,month]=key.split('-').map(Number);
 const first=new Date(Date.UTC(year,month-1+offset,1));
 const last=new Date(Date.UTC(year,month+offset,0));
 return {from:first.toISOString().slice(0,10),to:last.toISOString().slice(0,10)};
}
export function isPriced(o:Order){
 return o.orderType!=='Custom'||Number(o.customDetails?.finalPrice)>0;
}
export function inQueue(o:Order,q:Queue){
 const active=PREPARATION_STATUSES.includes(o.status);
 const paid=o.payment.paymentStatus==='Verified'||o.payment.method==='COD';
 switch(q){
  case 'all':return true;
  case 'priced':return isPriced(o);
  case 'custom':return o.orderType==='Custom';
  case 'quotes':return !isPriced(o)&&o.status!=='Cancelled'&&o.status!=='Delivered';
  case 'pending':return isPriced(o)&&(o.status==='Order Placed'||o.status==='Pending');
  case 'prepare':return active&&o.status!=='In Preparation'&&paid&&isPriced(o)&&!o.refundPending&&!o.courierShipment&&!o.delayedCancellation&&o.payment.paymentStatus!=='Refunded';
  case 'preparing':return o.status==='In Preparation';
  case 'ship':return o.status==='Ready for Ship';
  case 'reviews':return paymentReviewDue(o)!==null;
  case 'unpaid':return isPriced(o)&&active&&!paid&&o.payment.paymentStatus!=='Refunded';
  case 'issues':return ['Delivery Delayed','Delivery Attempted','Undeliverable','Returning to Origin (RTO)'].includes(o.status);
  case 'refunds':return Boolean(o.refundPending||['Refund Requested','Under Verification','Return Received'].includes(o.refundRequest?.status||'')||['Cancellation Requested','Under Review','Parcel Lost'].includes(o.delayedCancellation?.status||''));
 }
}
export function matches(o:Order,s:Selection,day=indiaDay(o.createdAt)){
 return (!s.from||day>=s.from)&&(!s.to||day<=s.to)&&(!s.status||s.status===o.status)&&inQueue(o,s.queue??'all');
}
export function totals(orders:Order[]){
 let count=0,value=0,paid=0,delivered=0,cancelled=0;
 const statuses=new Map<OrderStatus,number>();
 for(const o of orders){
  if(!isPriced(o))continue;
  count++;
  statuses.set(o.status,(statuses.get(o.status)??0)+1);
  if(o.status==='Cancelled'){cancelled++;continue}
  if(o.status==='Delivered')delivered++;
  if(o.payment.paymentStatus==='Refunded')continue;
  const amount=Math.round(100*(o.orderType==='Custom'?o.customDetails!.finalPrice!:o.totalAmount));
  if(!Number.isFinite(amount))continue;
  value+=amount;
  if(o.payment.paymentStatus==='Verified')paid+=amount;
 }
 return {count,value:value/100,paid:paid/100,delivered,cancelled,statuses};
}
export function trend(rows:{day:string;order:Order}[],from:string,to:string){
 if(!from||!to||from>to)return [];
 const days=(Date.parse(to)-Date.parse(from))/86400000;
 const size=days<31?10:days<731?7:4;
 const groups=new Map<string,Order[]>();
 const cursor=new Date(from);
 if(size<10)cursor.setUTCDate(1);
 if(size===4)cursor.setUTCMonth(0);
 while(cursor.toISOString().slice(0,size)<=to.slice(0,size)){
  groups.set(cursor.toISOString().slice(0,size),[]);
  if(size===10)cursor.setUTCDate(cursor.getUTCDate()+1);
  else cursor.setUTCMonth(cursor.getUTCMonth()+(size===7?1:12));
 }
 for(const {day,order} of rows)if(day>=from&&day<=to)groups.get(day.slice(0,size))?.push(order);
 return Array.from(groups,([key,orders])=>({key,...totals(orders)}));
}
