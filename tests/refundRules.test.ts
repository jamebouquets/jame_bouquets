import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canRequestRefund,REFUND_NEXT,refundDeadline,refundTotal} from '../shared/accountOrderRules';

test('late delivered claims remain eligible, but duplicate and legacy claims do not',()=>{const order={status:'Delivered',deliveredAt:'2025-01-01',payment:{paymentStatus:'Verified'}};assert.equal(canRequestRefund(order),true);assert.equal(canRequestRefund({...order,refundRequest:{}}),false);assert.equal(canRequestRefund({...order,exchangeRequest:{}}),false);assert.equal(canRequestRefund({...order,status:'Shipped'}),false);assert.equal(canRequestRefund({...order,payment:{paymentStatus:'Refunded'}}),false);});
test('refund workflow cannot skip verified return or record completion twice',()=>{assert.ok(!REFUND_NEXT['Refund Requested'].includes('Refund Completed'));assert.ok(!REFUND_NEXT['Refund Approved'].includes('Refund Initiated'));assert.ok(REFUND_NEXT['Return Picked Up'].includes('Refund Initiated'));assert.ok(REFUND_NEXT['Refund Initiated'].includes('Refund Completed'));assert.deepEqual(REFUND_NEXT['Refund Completed'],[]);});
test('48-hour deadline and full refund amount including fees',()=>{assert.equal(refundDeadline('2026-12-05T00:00:00.000Z'),'2026-12-07T00:00:00.000Z');assert.equal(refundTotal({totalAmount:580,codHandlingCharge:15}),580);});
