export const EXPECTED_MARKETING_SENDER='offers@jamebouquets.in';
// Read-only list check. Never exposes credentials or creates/sends campaigns.
export async function brevoMarketingStatus(request:typeof fetch=fetch,env:NodeJS.ProcessEnv=process.env){
 const key=env.BREVO_API_KEY?.trim(),listId=Number(env.BREVO_LIST_ID),manualListId=Number(env.BREVO_MANUAL_LIST_ID);
 const configured=Boolean(key&&Number.isSafeInteger(listId)&&listId>0&&Number.isSafeInteger(manualListId)&&manualListId>0&&manualListId!==listId&&env.BREVO_SENDER_EMAIL?.trim().toLowerCase()===EXPECTED_MARKETING_SENDER&&env.BREVO_SENDER_NAME?.trim()&&env.BREVO_REPLY_TO?.trim());
 if(!configured||!key)return {configured:false,connected:false};
 try{
   const results=await Promise.all([listId,manualListId].map(id=>request('https://api.brevo.com/v3/contacts/lists/'+id,{headers:{'api-key':key,accept:'application/json'},signal:AbortSignal.timeout(8000),redirect:'error'})));
   return {configured:true,connected:results.every(res=>res.ok),listId,manualListId};
 }catch{return {configured:true,connected:false,listId,manualListId};}
}

export function marketingConfig(env=process.env){
 const key=env.BREVO_API_KEY?.trim(),listId=Number(env.BREVO_LIST_ID),manualListId=Number(env.BREVO_MANUAL_LIST_ID),senderEmail=env.BREVO_SENDER_EMAIL?.trim(),senderName=env.BREVO_SENDER_NAME?.trim(),replyTo=env.BREVO_REPLY_TO?.trim();
 if(!key||!Number.isSafeInteger(listId)||listId<1||!Number.isSafeInteger(manualListId)||manualListId<1||manualListId===listId||!senderEmail||senderEmail.toLowerCase()!==EXPECTED_MARKETING_SENDER||!senderName||!replyTo)throw Error('Brevo is not configured.');
 return {key,listId,manualListId,senderEmail,senderName,replyTo};
}
export function marketingSyncConfigured(env=process.env){try{marketingConfig(env);return true;}catch{return false;}}
export class BrevoError extends Error{constructor(readonly status:number){super('Brevo request failed ('+status+').');}}
export async function brevoRequest(path:string,method='GET',body?:unknown,request:typeof fetch=fetch):Promise<any>{
 const {key}=marketingConfig();
 const res=await request('https://api.brevo.com/v3/'+path,{method,headers:{'api-key':key,accept:'application/json','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!res.ok)throw new BrevoError(res.status);
 if(res.status===204)return {};
 return await res.json().catch(()=>({}));
}
export function providerSuppressed(contact:any,listId:number){
 return contact?.emailBlacklisted===true||(Array.isArray(contact?.listUnsubscribed)&&contact.listUnsubscribed.includes(listId));
}
export async function readBrevoContact(email:string){
 try{return await brevoRequest('contacts/'+encodeURIComponent(email));}catch(e){if(e instanceof BrevoError&&e.status===404)return null;throw e;}
}
export async function removeMarketingContact(email:string,allLists=false){
 const {listId,manualListId}=marketingConfig();
 try{await brevoRequest('contacts/'+encodeURIComponent(email),'PUT',{unlinkListIds:allLists?[listId,manualListId]:[listId]});}catch(e){if(!(e instanceof BrevoError&&e.status===404))throw e;}
}

export async function marketingContactSuppressed(email:string){const {listId,manualListId}=marketingConfig();const contact=await readBrevoContact(email);return providerSuppressed(contact,listId)||providerSuppressed(contact,manualListId);}
