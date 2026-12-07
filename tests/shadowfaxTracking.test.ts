import test from 'node:test';
import assert from 'node:assert/strict';
import { webhookAuthorized, eventTime, trackingEvent, canAdvance, applyTrackingEvent, startShadowfaxReconciliation, shipmentReference, matchesShipmentReference } from '../server/shadowfaxTracking';
const secret='a'.repeat(48);
test('parallel backend does not poll the shared database until explicitly enabled', (t) => {
  const previousFlag = process.env.SHADOWFAX_RECONCILIATION_ENABLED;
  const previousToken = process.env.SHADOWFAX_API_TOKEN;
  let databaseCalls = 0;
  const interval = t.mock.method(globalThis, 'setInterval', (() => ({ unref() {} })) as any);
  const getOrders = async () => { databaseCalls++; return null; };
  try {
    process.env.SHADOWFAX_API_TOKEN = 'test-token';
    for (const value of [undefined, 'false', '1']) {
      if (value === undefined) delete process.env.SHADOWFAX_RECONCILIATION_ENABLED;
      else process.env.SHADOWFAX_RECONCILIATION_ENABLED = value;
      startShadowfaxReconciliation(getOrders);
    }
    assert.equal(databaseCalls, 0);
    assert.equal(interval.mock.callCount(), 0);
    process.env.SHADOWFAX_RECONCILIATION_ENABLED = 'true';
    startShadowfaxReconciliation(getOrders);
    assert.equal(databaseCalls, 1);
    assert.equal(interval.mock.callCount(), 1);
  } finally {
    if (previousFlag === undefined) delete process.env.SHADOWFAX_RECONCILIATION_ENABLED;
    else process.env.SHADOWFAX_RECONCILIATION_ENABLED = previousFlag;
    if (previousToken === undefined) delete process.env.SHADOWFAX_API_TOKEN;
    else process.env.SHADOWFAX_API_TOKEN = previousToken;
  }
});
test('webhook requires the correct independent bearer secret',()=>{
  assert.equal(webhookAuthorized('Bearer '+secret,secret),true);
  assert.equal(webhookAuthorized('Token '+secret,secret),true);
  for(const input of [undefined,'Bearer wrong','Token wrong',secret])assert.equal(webhookAuthorized(input,secret),false);
  assert.equal(webhookAuthorized('Bearer short','short'),false);
});
test('normalizes IST and UTC timestamps, rejects missing/invalid dates and unknown codes',()=>{
  assert.equal(eventTime('2026-06-09 10:30:00'),'2026-06-09T05:00:00.000Z');
  assert.equal(eventTime('2026-06-09T10:30:00Z'),'2026-06-09T10:30:00.000Z');
  assert.equal(eventTime('bad'),null);
  assert.equal(trackingEvent({status_id:'unknown',last_updated:'2026-06-09 10:30:00'}),null);
  assert.equal(trackingEvent({status_id:'ofd'}),null);
});
const event=trackingEvent({status_id:'delivered',last_updated:'2026-06-09 10:30:00'})!;
const order={_id:'id',status:'Ready for Ship',courierShipment:{provider:'shadowfax',environment:'production',waybill:'SF1',trackingEventAt:'2026-06-09T04:00:00.000Z',trackingCode:'ofd'}};
test('duplicate, older and terminal events cannot regress an order',()=>{
  assert.equal(canAdvance(order,event),true);
  assert.equal(canAdvance({...order,courierShipment:{...order.courierShipment,trackingEventAt:event.at}},event),false);
  assert.equal(canAdvance({...order,status:'Delivered'},event),true); // repair an already delivered order's stale courier history
  assert.equal(canAdvance({...order,courierShipment:{...order.courierShipment,trackingCode:'rts_d'}},event),false);
});
test('atomic update records delivery but never modifies payment or dispatch state',async()=>{
  let args:any[]=[];
  const collection={updateOne:async(...a:any[])=>{args=a;return {modifiedCount:1};}} as any;
  assert.equal(await applyTrackingEvent(collection,order,event,'2026-06-10'),true);
  assert.equal(args[0]['courierShipment.environment'],'production');
  assert.equal(args[0]['courierShipment.waybill'],'SF1');
  assert.equal(args[1].$set.status,'Delivered');
  assert.equal(args[1].$set['courierShipment.trackingStatus'],'Delivered');
  assert.equal(args[1].$set['courierShipment.promisedDeliveryDate'],'2026-06-10');
  assert.equal(Object.keys(args[1].$set).some(k=>k.startsWith('payment')),false);
  assert.equal(Object.hasOwn(args[1].$set,'courierShipment.state'),false);
});

test('tracking uses the immutable booking ID after a website order reference changes',()=>{const changed={...order,orderNumber:'O-271126#1-1',courierShipment:{...order.courierShipment,clientOrderId:'O-271126#2-1'}};assert.equal(shipmentReference(changed),'O-271126#2-1');assert.equal(matchesShipmentReference(changed,'O-271126#2-1'),true);assert.equal(matchesShipmentReference(changed,'O-271126#1-1'),false);assert.equal(matchesShipmentReference(changed,undefined),false);assert.equal(matchesShipmentReference({...order,orderNumber:'old'},'old'),true);});
test('backfill of a manually delivered order does not enqueue historical emails',async()=>{let patch:any;const col={updateOne:async(_filter:any,p:any)=>{patch=p;return {modifiedCount:1};}} as any;const delivered={...order,status:'Delivered'};const picked=trackingEvent({status_id:'picked',last_updated:'2026-06-09 10:00:00'})!;assert.equal(await applyTrackingEvent(col,delivered,picked),true);assert.equal(patch.$addToSet,undefined);assert.equal(patch.$set.status,undefined);});
