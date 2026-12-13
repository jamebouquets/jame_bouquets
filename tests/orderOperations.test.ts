import test from 'node:test';
import assert from 'node:assert/strict';
import {canCancelOrder,canPermanentlyDeleteOrder,canSetManualStatus,refundTotal,matchesApprovedRefund,paymentReviewDue,carrierOrderStatus} from '../shared/accountOrderRules';

const paid={payment:{method:'PREPAID',paymentStatus:'Verified'},status:'Order Placed'};
test('standard manual steps cannot jump to dispatch or delivery',()=>{
  const path=['Order Placed','Pending','Confirmed','In Preparation','Ready for Ship','Shipped','In Transit','Out for Delivery','Delivered'];
  for(const [i,status] of path.entries()){
    const order={...paid,status};
    for(const [j,next] of path.entries()){
      assert.equal(canSetManualStatus(order,next),j===i+1,status+' to '+next);
    }
  }
  assert.equal(canSetManualStatus({...paid,status:'Out for Delivery'},'Delivery Attempted'),true);
  assert.equal(carrierOrderStatus('delivered'),'Delivered');
});
test('manual custom dispatch requires paid order and accepts the existing ready step',()=>{
  const custom={...paid,orderType:'Custom'};
  assert.equal(canSetManualStatus(custom,'Ready for Ship'),true);
  assert.equal(canSetManualStatus({...custom,payment:{method:'PREPAID',paymentStatus:'Awaiting Payment'}},'Ready for Ship'),false);
  assert.equal(canSetManualStatus(custom,'Delivered'),false);
  assert.equal(canSetManualStatus({...paid,status:'In Preparation',payment:{method:'COD',paymentStatus:'Pending on Delivery'}},'Ready for Ship'),true);
});
test('a submission gets 24 hours for review even without a reference and cannot release stock',()=>{
  const order={status:'Order Placed',payment:{method:'PREPAID',paymentStatus:'Awaiting Payment',submittedAt:'2026-12-12T06:00:00Z',transactionRef:''}};
  assert.equal(paymentReviewDue(order),Date.parse('2026-12-13T06:00:00Z'));
  assert.equal(canCancelOrder(order),false);
  assert.equal(canPermanentlyDeleteOrder(order,true),false);
  assert.equal(canSetManualStatus(order,'Cancelled'),false);
  assert.equal(paymentReviewDue(paid),null);
  assert.equal(canCancelOrder(paid),true);
});
test('discounted verified amount includes fees and no custom cancellation deduction',()=>{
  const order={...paid,subtotal:500,discountAmount:50,deliveryFee:25,codHandlingCharge:10,totalAmount:485};
  assert.equal(refundTotal(order),485);
  assert.equal(matchesApprovedRefund(order,485),true);
  assert.equal(matchesApprovedRefund(order,500),false);
  assert.equal(matchesApprovedRefund({...order,payment:{paymentStatus:'Awaiting Payment'}},485),false);
  assert.equal(matchesApprovedRefund({...order,subtotal:450},485),false);
  assert.equal(refundTotal({...paid,orderType:'Custom',subtotal:400,deliveryFee:60,totalAmount:460}),460);
});

import {productWrite} from '../server/productWrite';
test('an older product edit leaves live stock untouched after a sale',()=>{
  const edit=productWrite({id:'p',title:'Updated',stockLeft:10,inStock:true},'now');
  assert.deepEqual(edit.$setOnInsert,{stockLeft:10,inStock:true});
  const current={id:'p',title:'Old',stockLeft:9,inStock:false};
  assert.deepEqual({...current,...edit.$set},{...current,title:'Updated',updatedAt:'now'});
});
