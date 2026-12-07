import {useEffect,useState} from 'react';
import {Mail} from 'lucide-react';
import {API_URL} from '../services/apiBase';
type Preference={subscribed:boolean;pending?:boolean;campaignsEnabled:boolean};
const headers={'Content-Type':'application/json','X-JG-Client':'1'};
async function request(method:'GET'|'PUT',subscribed?:boolean):Promise<Preference>{
  const res=await fetch(API_URL+'/api/customers/marketing-preference',{method,headers,credentials:'include',cache:'no-store',...(method==='PUT'?{body:JSON.stringify({subscribed})}:{})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||typeof data.subscribed!=='boolean')throw Error(data.error||'Email preferences unavailable.');
  return data;
}
export default function MarketingPreferences({preview=false}:{preview?:boolean}){
 const [value,setValue]=useState<Preference|null>(preview?{subscribed:false,campaignsEnabled:false}:null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{if(preview)return;let live=true;request('GET').then(v=>{if(live)setValue(v)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false};},[preview]);
 async function save(subscribed:boolean){if(busy)return;if(preview){setValue({subscribed,campaignsEnabled:false});return;}setBusy(true);setError('');setNotice('');try{const next=await request('PUT',subscribed);setValue(next);setNotice(next.pending?'Your renewed consent has been recorded. Contact support to review the email provider restriction.':next.subscribed?'Subscription preference saved.':'You have opted out of promotional emails.');}catch(e){setError(e instanceof Error?e.message:'Could not save preference.');}finally{setBusy(false);}}
 const status=value?.pending?'Review required':value?.subscribed?'Subscribed':'Unsubscribed';
 return <section className="max-w-xl rounded-xl border border-[var(--jp-line)] p-5">
   <div className="flex items-center gap-3"><Mail size={22} strokeWidth={1.5}/><h3 className="text-base font-medium">Promotional emails</h3>{value&&<span className="ml-auto rounded-full border border-[var(--jp-line)] px-3 py-1 text-xs" role="status">{status}</span>}</div>
   <p className="mt-3 text-sm text-[var(--jp-muted)]">Receive exclusive offers, discounts and new arrival updates from Jame Bouquets.</p>
   {value?<button type="button" disabled={busy} data-studio-action={preview?'local':undefined} className={'mt-5 w-full rounded-lg border px-4 py-3 text-sm disabled:opacity-50 '+(value.subscribed?'border-[var(--jp-line)]':'border-[var(--jp-primary)] bg-[var(--jp-primary)] text-[var(--jp-on-primary)]')} onClick={()=>void save(!value.subscribed)}>{busy?'Saving…':value.subscribed?'Unsubscribe':'Subscribe Again'}</button>:!error&&<p className="mt-3 text-xs">Loading preferences…</p>}
   {value?.pending&&<div className="mt-3 text-xs">Your email is restricted by our email provider. Your renewed consent has been recorded. Please <a className="underline" href="mailto:mail@jamebouquets.in?subject=Promotional%20email%20subscription">contact support</a> for review, then try again. <button type="button" className="underline" disabled={busy} onClick={()=>void save(false)}>Cancel request</button></div>}
   <p className="mt-4 text-xs text-[var(--jp-muted)]">Your account, order and delivery emails will continue regardless of this preference.</p>
   {value&&!value.campaignsEnabled&&<p className="mt-2 text-xs">Marketing emails are not active yet.</p>}
   {error&&<p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}{notice&&<p role="status" className="mt-2 text-xs">{notice}</p>}
 </section>;
}
