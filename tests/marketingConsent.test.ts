import test from 'node:test';
import assert from 'node:assert/strict';
import {marketingSubscribed,recordMarketingPreference,MARKETING_CONSENT_VERSION} from '../shared/marketingConsent';
import {brevoMarketingStatus,marketingSyncConfigured} from '../server/brevoMarketing';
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
 const env={BREVO_API_KEY:'fake-secret',BREVO_LIST_ID:'8',BREVO_MANUAL_LIST_ID:'9',BREVO_SENDER_EMAIL:'offers@jamebouquets.in',BREVO_SENDER_NAME:'Example',BREVO_REPLY_TO:'help@example.com'};
 const mocked:typeof fetch=async (input,init)=>{assert.ok(['https://api.brevo.com/v3/contacts/lists/8','https://api.brevo.com/v3/contacts/lists/9'].includes(String(input)));assert.equal(new Headers(init?.headers).get('api-key'),'fake-secret');return new Response('{}',{status:200});};
 assert.deepEqual(await brevoMarketingStatus(mocked,env),{configured:true,connected:true,listId:8,manualListId:9});
 assert.deepEqual(await brevoMarketingStatus(mocked,{}),{configured:false,connected:false});
 assert.equal(marketingSyncConfigured(env),true);
 assert.equal(marketingSyncConfigured({...env,BREVO_CAMPAIGNS_ENABLED:'false'}),true);
 assert.equal(marketingSyncConfigured({...env,BREVO_SENDER_EMAIL:'wrong@jamebouquets.in'}),false);
 assert.equal(marketingSyncConfigured({...env,BREVO_MANUAL_LIST_ID:'8'}),false);
});

import {campaignFields,campaignHtml} from '../shared/marketingCampaign';
import {providerSuppressed} from '../server/brevoMarketing';
test('campaign composer rejects unsafe links and escapes user content',()=>{
 const input={name:'Offer',subject:'Offers',heading:'<script>',message:'{{ contact.EMAIL }}',buttonText:'Shop',buttonUrl:'https://jamebouquets.in',imageUrl:'',coupon:''};
 assert.equal(campaignFields({...input,buttonUrl:'javascript:alert(1)'}),null);
 const fields=campaignFields(input)!;
 const html=campaignHtml(fields);
 assert.ok(html.includes('&lt;script&gt;'));
 assert.ok(!html.includes('{{ contact.EMAIL }}'));
 assert.ok(html.includes('{{ unsubscribe }}'));
 assert.ok(!campaignHtml(fields,true).includes('{{ unsubscribe }}'));
});
test('provider unsubscribe and blocklist take precedence',()=>{
 assert.equal(providerSuppressed({emailBlacklisted:true},3),true);
 assert.equal(providerSuppressed({listUnsubscribed:[3]},3),true);
 assert.equal(providerSuppressed({listUnsubscribed:[4]},3),false);
});

import {audienceListIds} from '../shared/marketingAudience';
test('campaign audience is explicit and maps to distinct configured lists',()=>{
 assert.deepEqual(audienceListIds('website',8,9),[8]);
 assert.deepEqual(audienceListIds('manual',8,9),[9]);
 assert.deepEqual(audienceListIds('both',8,9),[8,9]);
 assert.throws(()=>audienceListIds(undefined,8,9));
 assert.throws(()=>audienceListIds('both',8,8));
});

import {recordResubscribeRequest} from '../shared/marketingConsent';
test('renewed consent for provider-blocked contacts remains non-sendable',()=>{const p=recordResubscribeRequest(new Date('2026-12-07T00:00:00Z'));assert.equal(p.resubscribeRequestedAt,'2026-12-07T00:00:00.000Z');assert.equal(marketingSubscribed(p),false);});
