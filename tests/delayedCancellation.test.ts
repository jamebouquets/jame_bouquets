import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dispatchTime,canRequestDelayedCancellation,delayedCancellationOpen,DELAYED_CANCEL_NEXT,canRequestRefund} from '../shared/accountOrderRules';

const shippedAt='2026-11-01T00:00:00.000Z';
const base={status:'In Transit',shippedAt};
const boundary=Date.parse(shippedAt)+16*86400000;
test('standard delayed cancellation opens strictly after sixteen days of verified dispatch',()=>{
 assert.equal(canRequestDelayedCancellation(base,boundary),false);
 assert.equal(canRequestDelayedCancellation(base,boundary+1),true);
 assert.equal(canRequestDelayedCancellation({...base,status:'Delivered'},boundary+1),false);
 assert.equal(canRequestDelayedCancellation({...base,status:'Ready for Ship'},boundary+1),false);
 assert.equal(canRequestDelayedCancellation({...base,shippedAt:undefined,createdAt:shippedAt},boundary+1),false);
 assert.equal(canRequestDelayedCancellation({...base,delayedCancellation:{}},boundary+1),false);
});
test('legacy pickup history supplies dispatch date, not booking or transit timestamps',()=>{
 assert.equal(dispatchTime({courierShipment:{trackingHistory:[{code:'new',at:'2026-10-30T00:00:00Z'},{code:'picked',at:shippedAt}]}}),Date.parse(shippedAt));
 assert.equal(dispatchTime({courierShipment:{trackingHistory:[{code:'new',at:shippedAt}]}}),null);
});
test('approved cancellation cannot skip carrier reconciliation; terminal requests are closed',()=>{
 assert.ok(!DELAYED_CANCEL_NEXT['Cancellation Approved'].includes('Refund Initiated'));
 assert.ok(DELAYED_CANCEL_NEXT['Return Received'].includes('Refund Initiated'));
 assert.ok(DELAYED_CANCEL_NEXT['Parcel Lost'].includes('Cancelled - No Payment'));
 assert.deepEqual(DELAYED_CANCEL_NEXT['Refund Completed'],[]);
 assert.equal(delayedCancellationOpen({delayedCancellation:{status:'Under Review'}}),true);
 assert.equal(canRequestRefund({status:'Delivered',delayedCancellation:{status:'Under Review'}}),false);
 assert.equal(canRequestRefund({status:'Delivered',delayedCancellation:{status:'Cancellation Rejected'}}),true);
});
