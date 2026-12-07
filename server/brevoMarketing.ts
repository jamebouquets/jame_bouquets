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
