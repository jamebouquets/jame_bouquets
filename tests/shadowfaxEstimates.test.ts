import test from 'node:test';
import assert from 'node:assert/strict';
import { shadowfaxEstimates } from '../shared/shadowfaxEstimates';
import { customerShippingFee } from '../shared/deliveryModes';

function fixture(){
  const calls = {coverage:0,rates:0,fail:false};
  const api = shadowfaxEstimates(async(path,body)=>{
    if(body){
      calls.rates++;
      if(calls.fail) throw Error('offline');
      return {message:'Success',shipping_rate:50,gst:9};
    }
    calls.coverage++;
    const code = new URL(path,'https://example.org').searchParams.get('pincodes');
    return [{code,services:code==='999999'?[]:['Regular','Marketplace','RTS']}];
  },()=> 'staging',()=> '742101');
  return {calls,...api};
}

test('free products share coverage, paid carts share matching rates only',async()=>{
  const {calls,charge}=fixture();
  const quote=(subtotal:number,grams:number)=>charge('700001',grams,false,customerShippingFee(1,subtotal,500,'standard')===0);
  assert.deepEqual(await Promise.all([quote(500,200),quote(600,400)]),[null,null]);
  assert.equal(calls.coverage,3);
  assert.equal(calls.rates,0);
  assert.deepEqual(await Promise.all([quote(499,200),quote(400,200)]),[59,59]);
  await quote(300,200);
  assert.equal(calls.rates,1);
  await quote(400,400);
  assert.equal(calls.rates,2);
  assert.equal(calls.coverage,3);
  await charge('700002',400,false,false);
  assert.equal(calls.coverage,4);
  assert.equal(calls.rates,3);
});
test('free delivery still rejects uncovered destinations',async()=>{
  const {calls,charge}=fixture();
  await assert.rejects(charge('999999',200,false,true),/UNSERVICEABLE/);
  assert.equal(calls.rates,0);
});
test('failures retry and fulfilment requests refresh coverage and rate',async()=>{
  const {calls,charge}=fixture();
  calls.fail=true;
  await assert.rejects(charge('700001',200,false,false),/offline/);
  calls.fail=false;
  await charge('700001',200,false,false);
  await charge('700001',200,true,false);
  assert.equal(calls.rates,3);
  assert.equal(calls.coverage,6);
});
test('rates expire before coverage',async t=>{
  let now=0;
  t.mock.method(Date,'now',()=>now);
  const {calls,charge}=fixture();
  await charge('700001',200,false,false);
  now=300000;
  await charge('700001',200,false,false);
  assert.equal(calls.rates,2);
  assert.equal(calls.coverage,3);
  now=1800000;
  await charge('700001',200,false,true);
  assert.equal(calls.coverage,6);
});

test('saved PIN defaults and manual selections remain separate by account',async()=>{
  const {deliveryPinFor,rememberDeliveryPin}=await import('../src/deliveryPin');
  const pins=new Map<string,string>();
  const previous=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:pins.get.bind(pins),setItem:pins.set.bind(pins),removeItem:pins.delete.bind(pins)
  }});
  try {
    assert.equal(deliveryPinFor('a','700001'),'700001');
    rememberDeliveryPin('a','700002');
    assert.equal(deliveryPinFor('a','700001'),'700002');
    assert.equal(deliveryPinFor('b','700003'),'700003');
    rememberDeliveryPin('a','');
    assert.equal(deliveryPinFor('a','700001'),'700001');
  } finally {
    if(previous) Object.defineProperty(globalThis,'sessionStorage',previous);
    else Reflect.deleteProperty(globalThis,'sessionStorage');
  }
});
