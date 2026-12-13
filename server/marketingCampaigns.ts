import type {Db} from 'mongodb';
import {randomUUID} from 'node:crypto';
import {marketingSubscribed,recordMarketingPreference} from '../shared/marketingConsent';
import {validAudience,audienceListIds} from '../shared/marketingAudience';
import {campaignFields,campaignHtml,type CampaignFields} from '../shared/marketingCampaign';
import {brevoRequest,marketingConfig,providerSuppressed,readBrevoContact,removeMarketingContact,marketingSyncConfigured} from './brevoMarketing';
const listFilter={isVerified:true,needsBasicDetails:{$ne:true},accountDeletion:{$exists:false},'marketingPreference.subscribed':true};
const emailOK=(v:unknown):v is string=>typeof v==='string'&&v.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
export const marketingEnabled=()=>process.env.BREVO_CAMPAIGNS_ENABLED==='true';
let syncing:Promise<{subscribers:number;suppressed:number;removed:number}>|null=null;
// Dedicated list: reconcile against current verified, consenting customer records only.
// Never clear a provider blocklist or list unsubscribe marker.
export function reconcileMarketing(db:Db,onlyEmail?:string){
 if(!onlyEmail&&syncing)return syncing;
 const work=async()=>{
  const {listId}=marketingConfig(),customers=db.collection<any>('customers'),legacy=db.collection<any>('Customerinfo');
  const rows=await customers.find(onlyEmail?{...listFilter,email:onlyEmail}:listFilter,{projection:{email:1,marketingPreference:1,id:1}}).limit(501).toArray();
  if(rows.length>500)throw Error('Subscriber count exceeds the safe reconciliation limit.');
  const eligible=new Map<string,any>(rows.filter(r=>emailOK(r.email)&&marketingSubscribed(r.marketingPreference)).map(r=>[r.email,r]));
  let remote:any[]=[];
  for(let offset=0;!onlyEmail&&offset<=1000;offset+=100){
    const page=await brevoRequest('contacts/lists/'+listId+'/contacts?limit=100&offset='+offset);
    if(!Array.isArray(page.contacts))throw Error('Invalid list response.');
    remote.push(...page.contacts);if(page.contacts.length<100)break;
    if(offset===1000)throw Error('List exceeds the safe reconciliation limit.');
  }
  let suppressed=0,removed=0,subscribers=0;
  const members=new Map(remote.filter(c=>emailOK(c.email)).map(c=>[String(c.email).toLowerCase(),c]));
  for(const email of members.keys())if(!eligible.has(email)){await removeMarketingContact(email);removed++;}
  for(const [email,row] of eligible){
    const contact=await readBrevoContact(email);
    if(providerSuppressed(contact,listId)){
      const next=recordMarketingPreference(false,'brevo')!;
      const filter={id:row.id,'marketingPreference.recordedAt':row.marketingPreference.recordedAt,'marketingPreference.subscribed':true};
      await customers.updateOne(filter,{$set:{marketingPreference:next}});
      await legacy.updateOne(filter,{$set:{marketingPreference:next}});
      if(onlyEmail||members.has(email))await removeMarketingContact(email);
      suppressed++;continue;
    }
    const current=await customers.findOne({...listFilter,email,'marketingPreference.recordedAt':row.marketingPreference.recordedAt});
    if(!current||!marketingSubscribed(current.marketingPreference)){if(onlyEmail||members.has(email))await removeMarketingContact(email);continue;}
    if(!contact||!Array.isArray(contact.listIds)||!contact.listIds.includes(listId)){
      if(contact)await brevoRequest('contacts/'+encodeURIComponent(email),'PUT',{listIds:[listId]});
      else await brevoRequest('contacts','POST',{email,listIds:[listId],updateEnabled:false});
    }
    const still=await customers.findOne({...listFilter,email,'marketingPreference.recordedAt':row.marketingPreference.recordedAt});
    if(!still){await removeMarketingContact(email);continue;}
    subscribers++;
  }
  return {subscribers,suppressed,removed};
 };
 if(onlyEmail)return work();
 syncing=work().finally(()=>{syncing=null;});
 return syncing;
}
// Keep signups local to one contact. Full reconciliation still runs before campaigns.
export async function syncMarketingIfConfigured(db:Db,email?:string){
 if(!marketingSyncConfigured())return;
 try{
   if(email!==undefined){
     if(emailOK(email))await reconcileMarketing(db,email.trim().toLowerCase());
     return;
   }
   // Persist the last successful sweep across sleeping server restarts.
   const jobs=db.collection<any>('background_jobs');
   const key='brevo:'+marketingConfig().listId;
   const now=Date.now();
   const last=await jobs.findOne({_id:key});
   if(last?.nextAt>now)return;
   const lock=await jobs.updateOne({_id:key,...(last?{nextAt:last.nextAt}:{nextAt:{$exists:false}})},
     {$set:{nextAt:now+3600000}},{upsert:!last});
   if(!lock.modifiedCount&&!lock.upsertedCount)return;
   await reconcileMarketing(db);
   await jobs.updateOne({_id:key,nextAt:now+3600000},{$set:{nextAt:Date.now()+86400000}});
 }catch{console.warn('Marketing subscriber synchronization deferred.');}
}
function campaigns(db:Db){return db.collection<any>('marketing_campaigns');}
export async function saveMarketingDraft(db:Db,input:unknown){
 const fields=campaignFields(input);if(!fields)throw Error('Complete the campaign fields and use valid HTTPS links.');
 const cfg=marketingConfig();
 // A draft has no recipient list until the final guarded dispatch.
 const remote=await brevoRequest('emailCampaigns','POST',{name:fields.name,subject:fields.subject,sender:{name:cfg.senderName,email:cfg.senderEmail},replyTo:cfg.replyTo,htmlContent:campaignHtml(fields)});
 if(!Number.isSafeInteger(remote.id)||remote.id<1)throw Error('Brevo did not return a campaign ID.');
 const item={id:randomUUID(),providerId:remote.id,fields,status:'draft',createdAt:new Date().toISOString()};
 await campaigns(db).insertOne(item);return {id:item.id,providerId:item.providerId,status:item.status};
}
export async function marketingHistory(db:Db){
 return await campaigns(db).find({},{projection:{_id:0,id:1,providerId:1,fields:1,status:1,createdAt:1,scheduledAt:1,sentAt:1,audience:1}}).sort({createdAt:-1}).limit(100).toArray();
}
export async function testMarketingDraft(db:Db,id:string,email:unknown){
 if(!emailOK(email))throw Error('Enter one valid test email.');
 const row=await campaigns(db).findOne({id,status:'draft'});if(!row)throw Error('Draft not found.');
 await brevoRequest('emailCampaigns/'+row.providerId+'/sendTest','POST',{emailTo:[email]});
}
export async function marketingReport(db:Db,id:string){
 const row=await campaigns(db).findOne({id});if(!row)throw Error('Campaign not found.');
 const remote=await brevoRequest('emailCampaigns/'+row.providerId);
 const stats=remote.statistics?.globalStats||{};
 const metric=(k:string)=>typeof stats[k]==='number'?stats[k]:null;
 return {status:remote.status||row.status,sent:metric('sent'),delivered:metric('delivered'),opens:metric('uniqueViews'),clicks:metric('uniqueClicks'),unsubscribes:metric('unsubscriptions')};
}
export async function queueMarketing(db:Db,id:string,when:unknown,audience:unknown){
 if(!validAudience(audience))throw Error('Choose a campaign audience.');
 if(!marketingEnabled())throw Error('Live campaigns are disabled pending verification.');
 const date=when===null?new Date():typeof when==='string'?new Date(when):new Date(NaN);
 if(!Number.isFinite(date.getTime())||date.getTime()<Date.now()-60000||date.getTime()>Date.now()+90*86400000)throw Error('Choose a valid delivery time within 90 days.');
 const updated=await campaigns(db).updateOne({id,status:'draft'},{$set:{status:'queued',scheduledAt:date.toISOString(),audience}});
 if(!updated.modifiedCount)throw Error('Campaign is not an available draft.');
}
export async function cancelMarketing(db:Db,id:string){
 const updated=await campaigns(db).updateOne({id,status:'queued'},{$set:{status:'draft'},$unset:{scheduledAt:'',audience:''}});
 if(!updated.modifiedCount)throw Error('Campaign is not queued.');
}
let draining=false;
export async function drainMarketing(db:Db){
 if(draining||!marketingEnabled())return;
 draining=true;
 try{
  // Claim once. An ambiguous provider error never causes automatic resending.
  const row=await campaigns(db).findOneAndUpdate({status:'queued',scheduledAt:{$lte:new Date().toISOString()}},{$set:{status:'dispatching',dispatchStartedAt:new Date().toISOString()}},{sort:{scheduledAt:1},returnDocument:'after'});
  if(!row)return;
  try{
   const {listId,manualListId}=marketingConfig();
   const listIds=audienceListIds(row.audience,listId,manualListId);
   const synced=await reconcileMarketing(db);
   let manualCount=0;
   if(listIds.includes(manualListId)){
    // Manual list is curated in Brevo; never import it into the website list.
    // Before dispatch remove explicit website opt-outs and deletion-pending accounts.
    let contacts:any[]=[];
    for(let offset=0;offset<=1000;offset+=100){
      const page=await brevoRequest('contacts/lists/'+manualListId+'/contacts?limit=100&offset='+offset);
      if(!Array.isArray(page.contacts))throw Error('Invalid manual list response.');
      contacts.push(...page.contacts);if(page.contacts.length<100)break;
      if(offset===1000)throw Error('Manual list exceeds reconciliation limit.');
    }
    const customers=db.collection<any>('customers');
    for(const item of contacts){
      if(!emailOK(item.email))throw Error('Invalid contact email.');
      const email=item.email.toLowerCase(),contact=await readBrevoContact(email);
      const customer=await customers.findOne({email},{projection:{accountDeletion:1,marketingPreference:1}});
      const pref=customer?.marketingPreference;
      if(customer?.accountDeletion||(pref?.subscribed===false&&pref.source!=='signup')){
        await removeMarketingContact(email,true);continue;
      }
      if(!contact||providerSuppressed(contact,manualListId))continue;
      manualCount++;
    }
   }
   if(!(listIds.includes(listId)?synced.subscribers:0)&&!manualCount)throw Error('No eligible subscribers.');
   await brevoRequest('emailCampaigns/'+row.providerId,'PUT',{recipients:{listIds}});
   await brevoRequest('emailCampaigns/'+row.providerId+'/sendNow','POST');
   await campaigns(db).updateOne({id:row.id,status:'dispatching'},{$set:{status:'submitted',sentAt:new Date().toISOString()}});
  }catch{await campaigns(db).updateOne({id:row.id,status:'dispatching'},{$set:{status:'review_required'}});}
 }finally{draining=false;}
}
