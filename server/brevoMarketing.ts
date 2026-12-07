// Read-only list check. Never exposes credentials or creates/sends campaigns.
export async function brevoMarketingStatus(request:typeof fetch=fetch,env:NodeJS.ProcessEnv=process.env){
 const key=env.BREVO_API_KEY?.trim(),listId=Number(env.BREVO_LIST_ID);
 const configured=Boolean(key&&Number.isSafeInteger(listId)&&listId>0&&env.BREVO_SENDER_EMAIL?.trim()&&env.BREVO_SENDER_NAME?.trim()&&env.BREVO_REPLY_TO?.trim());
 if(!configured||!key)return {configured:false,connected:false};
 try{
   const res=await request('https://api.brevo.com/v3/contacts/lists/'+listId,{headers:{'api-key':key,accept:'application/json'},signal:AbortSignal.timeout(8000),redirect:'error'});
   return {configured:true,connected:res.ok,listId};
 }catch{return {configured:true,connected:false,listId};}
}

export function marketingConfig(env=process.env){
 const key=env.BREVO_API_KEY?.trim(),listId=Number(env.BREVO_LIST_ID),senderEmail=env.BREVO_SENDER_EMAIL?.trim(),senderName=env.BREVO_SENDER_NAME?.trim(),replyTo=env.BREVO_REPLY_TO?.trim();
 if(!key||!Number.isSafeInteger(listId)||listId<1||!senderEmail||!senderName||!replyTo)throw Error('Brevo is not configured.');
 return {key,listId,senderEmail,senderName,replyTo};
}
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
export async function removeMarketingContact(email:string){
 const {listId}=marketingConfig();
 try{await brevoRequest('contacts/'+encodeURIComponent(email),'PUT',{unlinkListIds:[listId]});}catch(e){if(!(e instanceof BrevoError&&e.status===404))throw e;}
}
