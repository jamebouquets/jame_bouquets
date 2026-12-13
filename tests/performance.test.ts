import test from 'node:test';
import assert from 'node:assert/strict';
import {pollRevision,unchanged,catalogueFields,orderFields} from '../server/pollRevision';
import {visiblePoll} from '../src/services/visiblePoll';
import {syncMarketingIfConfigured} from '../server/marketingCampaigns';
import {recordMarketingPreference} from '../shared/marketingConsent';

test('catalogue refresh detects sales, deletions and edits even with unchanged timestamps',async()=>{
 const rows=[{id:'a',stockLeft:4,updatedAt:'yesterday'},{id:'b',stockLeft:1}];
 const revision=pollRevision(rows,catalogueFields);
 const collection={find:(_:any,{projection}:any)=>{assert.equal(projection.stockLeft,1);return {toArray:async()=>rows.slice().reverse()}}};
 assert.equal(await unchanged(collection,revision,catalogueFields),true);
 assert.notEqual(pollRevision(rows.slice(1),catalogueFields),revision);
 rows[0].stockLeft--;
 assert.equal(await unchanged(collection,revision,catalogueFields),false);
 assert.equal(await unchanged(collection,undefined,catalogueFields),false);
});

test('order checks include new payment submissions, mail and delivery events',()=>{
 const revision=(row:any)=>pollRevision([{id:'a',...row}],orderFields);
 for(const change of [{payment:{submittedAt:'now'}},{orderMailState:{confirmed:{state:'sent'}}},{courierShipment:{trackingCode:'ofd'}},{updatedAt:'now'},{status:'Delivered'}])
   assert.notEqual(revision({}),revision(change));
});

test('hidden tabs pause, overlapping triggers coalesce and cleanup detaches listeners',async t=>{
 const doc=Object.assign(new EventTarget(),{visibilityState:'hidden'});
 const win=Object.assign(new EventTarget(),{setInterval,clearInterval});
 Object.assign(globalThis,{document:doc,window:win});
 t.after(()=>{Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'document')});
 let n=0,now=0,finish=()=>{};
 t.mock.method(Date,'now',()=>now);
 const stop=visiblePoll(async()=>{n++;await new Promise<void>(resolve=>{finish=resolve})},60000);
 t.after(stop);
 assert.equal(n,0);
 doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));
 now+=20000;win.dispatchEvent(new Event('focus'));assert.equal(n,1);
 finish();await new Promise(resolve=>setImmediate(resolve));
 win.dispatchEvent(new Event('focus'));assert.equal(n,2);
 finish();stop();now+=20000;win.dispatchEvent(new Event('focus'));assert.equal(n,2);
});

test('Brevo opt-in reads one contact and daily check survives a restart',async t=>{
 const config={BREVO_API_KEY:'mock',BREVO_LIST_ID:'1',BREVO_MANUAL_LIST_ID:'2',BREVO_SENDER_EMAIL:'offers@jamebouquets.in',BREVO_SENDER_NAME:'Test',BREVO_REPLY_TO:'test@example.org'};
 const before={...process.env};Object.assign(process.env,config);
 t.after(()=>{for(const key of Object.keys(config))if(before[key]===undefined)delete process.env[key];else process.env[key]=before[key]});
 const row={id:'a',email:'a@example.org',marketingPreference:recordMarketingPreference(true,'signup')};
 let nextAt=0;
 const calls:string[]=[];
 t.mock.method(globalThis,'fetch',async (url:string)=>{
   calls.push(url);
   return Response.json(url.includes('/lists/')?{contacts:[row]}:{listIds:[1]});
 });
 const db:any={collection:(name:string)=>name==='background_jobs'?{
   findOne:async()=>nextAt?{nextAt}:null,
   updateOne:async(_:any,u:any)=>{nextAt=u.$set.nextAt;return {modifiedCount:1}}
 }:{find:(q:any)=>({limit:()=>({toArray:async()=>!q.email||q.email===row.email?[row]:[]})}),findOne:async()=>row}};
 await syncMarketingIfConfigured(db,row.email);
 assert.equal(calls.length,1);assert.ok(calls[0].endsWith('a%40example.org'));
 await syncMarketingIfConfigured(db);
 assert.equal(calls.length,3);
 assert.ok(nextAt>Date.now()+23*3600000);
 await syncMarketingIfConfigured(db);
 assert.equal(calls.length,3);
});
