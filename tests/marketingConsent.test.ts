import test from 'node:test';
import assert from 'node:assert/strict';
import {marketingSubscribed,recordMarketingPreference,MARKETING_CONSENT_VERSION} from '../shared/marketingConsent';
import {brevoMarketingStatus} from '../server/brevoMarketing';
test('marketing defaults off; only explicit boolean is recorded',()=>{
 assert.equal(marketingSubscribed(undefined),false);
 assert.equal(recordMarketingPreference('true','signup'),null);
 assert.equal(recordMarketingPreference(undefined,'signup'),null);
 const p=recordMarketingPreference(true,'signup',new Date('2026-12-07T00:00:00Z'));
 assert.deepEqual(p,{subscribed:true,source:'signup',version:MARKETING_CONSENT_VERSION,recordedAt:'2026-12-07T00:00:00.000Z'});
 assert.equal(marketingSubscribed(p),true);
 assert.equal(marketingSubscribed(recordMarketingPreference(false,'profile')),false);
});
test('Brevo status is read-only and does not disclose credentials',async()=>{
 const env={BREVO_API_KEY:'fake-secret',BREVO_LIST_ID:'3',BREVO_SENDER_EMAIL:'offers@example.com',BREVO_SENDER_NAME:'Example',BREVO_REPLY_TO:'help@example.com'};
 const mocked:typeof fetch=async (input,init)=>{assert.equal(String(input),'https://api.brevo.com/v3/contacts/lists/3');assert.equal(new Headers(init?.headers).get('api-key'),'fake-secret');return new Response('{}',{status:200});};
 assert.deepEqual(await brevoMarketingStatus(mocked,env),{configured:true,connected:true,listId:3});
 assert.deepEqual(await brevoMarketingStatus(mocked,{}),{configured:false,connected:false});
});
