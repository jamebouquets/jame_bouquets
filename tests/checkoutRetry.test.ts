import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {checkoutAttempt} from '../src/services/checkoutAttempt';
import {recoverCheckout,retryIdentity} from '../server/checkoutRetry';
import {completeAddress,canOrderForPin} from '../shared/checkoutFields';

const order={items:[{bouquet:{id:'abc'},quantity:1}],customer:{pincode:'700001',city:'Kolkata'},payment:{method:'PREPAID'},totalAmount:200};
test('network retries reuse the same order and prepaid access until confirmed',async()=>{
  const [first,second]=await Promise.all([checkoutAttempt(order),checkoutAttempt({...order,createdAt:'later'})]);
  assert.equal(first.key,second.key);
  const retry=retryIdentity(first.key,order,'');
  assert.match(retry.id,/^ord-[a-f0-9-]{36}$/);
  assert.equal(retry.id,retryIdentity(second.key,order,'').id);
  const saved={id:retry.id,orderNumber:'test',checkoutFingerprint:retry.fingerprint,paymentAccessHash:createHash('sha256').update(retry.token).digest('hex')};
  const db={collection:()=>({findOne:async({id}:{id:string})=>id===retry.id?saved:null})};
  const result=await recoverCheckout(db,retry);
  assert.equal(result?.paymentToken,retry.token);
  assert.deepEqual(result?.order,{id:retry.id,orderNumber:'test'});
  await assert.rejects(recoverCheckout(db,retryIdentity(first.key,order,'different')),/CONFLICT/);
  await assert.rejects(recoverCheckout(db,retryIdentity(first.key,{...order,totalAmount:201},'')),/CONFLICT/);
  assert.notEqual((await checkoutAttempt({...order,totalAmount:201})).key,first.key);
  first.complete();
  assert.notEqual((await checkoutAttempt(order)).key,first.key);
});
test('saved lines remain intact while new addresses require the house number',()=>{
  const parts={streetLocality:'Flat 2, House 12, Lane 3',houseNumber:'',landmark:''};
  assert.equal(completeAddress(parts,true),parts.streetLocality);
  assert.equal(completeAddress(parts,false),'');
  assert.equal(completeAddress({...parts,houseNumber:'12',streetLocality:'Lane 3'},false),'12, Lane 3');
});
test('entered PIN needs a matching successful quote',()=>{
  assert.equal(canOrderForPin('','','cart'),true);
  assert.equal(canOrderForPin('7000','old','old'),false);
  assert.equal(canOrderForPin('700001','','new'),false);
  assert.equal(canOrderForPin('700001','old','new'),false);
  assert.equal(canOrderForPin('700001','new','new'),true);
});
