import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canPermanentlyDeleteOrder,orderSequenceKey,highestOrderSequence} from '../shared/accountOrderRules';
test('unpaid expiry can be permanently deleted after cancellation',()=>{assert.equal(canPermanentlyDeleteOrder({status:'Cancelled',payment:{paymentStatus:'Awaiting Payment'}}),true);});
test('simulated paid orders can be removed, but live shipments cannot',()=>{const o={status:'Confirmed',payment:{paymentStatus:'Verified'}};assert.equal(canPermanentlyDeleteOrder(o),false);assert.equal(canPermanentlyDeleteOrder(o,true),true);assert.equal(canPermanentlyDeleteOrder({...o,courierShipment:{state:'pickup_requested'}},true),false);});
test('customer sequence rolls back to highest remaining order, never collides with surviving numbers',()=>{assert.equal(orderSequenceKey('O-091226#2-2')?.key,'customer-orders:2');assert.equal(orderSequenceKey('O-091226#G-2')?.key,'O-091226#G-');assert.equal(highestOrderSequence([]),0);assert.equal(highestOrderSequence([{orderNumber:'O-091226#2-1'},{orderNumber:'O-081226#2-3'}]),3);});

test('normal deletion permits unpaid unshipped orders but not an unverified payment claim',()=>{const o={status:'Order Placed',payment:{paymentStatus:'Awaiting Payment'}};assert.equal(canPermanentlyDeleteOrder(o),true);assert.equal(canPermanentlyDeleteOrder({...o,payment:{...o.payment,submittedAt:'2026-12-09'} }),false);});
