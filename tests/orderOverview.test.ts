import test from 'node:test';
import assert from 'node:assert/strict';
import type {Order} from '../src/types';
import {indiaDay,monthBounds,totals,trend,matches,inQueue} from '../src/services/orderOverview';

const sample=(props:Partial<Order>={})=>({
 id:'1',createdAt:'2026-12-31T18:30:00Z',status:'Confirmed',totalAmount:200,
 payment:{method:'PREPAID',paymentStatus:'Verified',paidAt:''},...props
} as Order);
const quote=sample({orderType:'Custom',customDetails:{finalPrice:425} as Order['customDetails']});
const enquiry=sample({orderType:'Custom',status:'Order Placed'});
test('Indian midnight, month rollover and inclusive end dates',()=>{
 assert.equal(indiaDay('2026-12-31T18:29:59Z'),'2026-12-31');
 assert.equal(indiaDay(sample().createdAt),'2027-01-01');
 assert.equal(matches(sample(),{from:'2027-01-01',to:'2027-01-01'}),true);
 assert.equal(matches(sample(),{to:'2026-12-31'}),false);
 assert.deepEqual(monthBounds('2027-01',-1),{from:'2026-12-01',to:'2026-12-31'});
 assert.equal(monthBounds('2024-03',-1).to,'2024-02-29');
});
test('reports separate enquiries, cancellations, refunds, COD and verified payments',()=>{
 const cod=sample({payment:{method:'COD',paymentStatus:'Pending on Delivery',paidAt:''}});
 const refunded=sample({payment:{method:'PREPAID',paymentStatus:'Refunded',paidAt:''}});
 const t=totals([enquiry,quote,sample({status:'Cancelled'}),sample({status:'Delivered'}),cod,refunded]);
 assert.equal(t.count,5);assert.equal(t.cancelled,1);assert.equal(t.delivered,1);
 assert.equal(t.value,825);assert.equal(t.paid,625);
 assert.equal(t.statuses.get('Confirmed'),3);
 assert.equal(inQueue(cod,'prepare'),true);
 assert.equal(inQueue(refunded,'prepare'),false);
});
test('only unresolved custom enquiries enter quote queue',()=>{
 assert.ok(inQueue(enquiry,'quotes'));assert.ok(!inQueue(enquiry,'prepare'));
 assert.ok(!inQueue(quote,'quotes'));assert.ok(inQueue(quote,'prepare'));
 assert.ok(!inQueue({...enquiry,status:'Cancelled'},'quotes'));
});
test('payment review, pending work, shipping issues and older orders stay actionable',()=>{
 const pending=sample({status:'Pending',payment:{method:'PREPAID',paymentStatus:'Awaiting Payment',paidAt:'',submittedAt:'2026-01-12'}});
 assert.ok(inQueue(pending,'pending'));assert.ok(inQueue(pending,'reviews'));
 assert.ok(!inQueue(pending,'prepare'));assert.ok(!inQueue({...pending,status:'Cancelled'},'reviews'));
 assert.ok(inQueue(sample({status:'Undeliverable'}),'issues'));
 assert.ok(matches(sample(),{queue:'prepare'}));assert.ok(!matches(sample(),{queue:'prepare',from:'2027-01-02'}));
 assert.ok(matches(sample({status:'In Preparation'}),{queue:'preparing'}));
});
test('chart fills missing periods and agrees with filtered totals',()=>{
 const rows=[{day:'2025-12-31',order:sample()},{day:'2026-02-02',order:quote}];
 const year=trend(rows,'2026-01-01','2026-12-31');
 assert.equal(year.length,12);assert.equal(year[0].count,0);assert.equal(year[1].value,425);
 assert.equal(year.reduce((sum,p)=>sum+p.count,0),1);
 assert.equal(trend(rows,'2025-12-30','2026-01-02').length,4);
 assert.equal(trend(rows,'2023-01-01','2026-12-31').length,4);
 assert.deepEqual(trend(rows,'2026-01-02','2026-01-01'),[]);
});
