import {useEffect,useState} from 'react';
import {API_URL} from '../services/apiBase';
type Preference={subscribed:boolean;campaignsEnabled:boolean};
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
 async function save(subscribed:boolean){if(preview||busy)return;setBusy(true);setError('');setNotice('');try{setValue(await request('PUT',subscribed));setNotice('Email preference saved.');}catch(e){setError(e instanceof Error?e.message:'Could not save preference.');}finally{setBusy(false);}}
 return <section className="mt-5 rounded-xl border border-[var(--jp-line)] p-4">
   <h3 className="text-sm font-medium">Email preferences</h3>
   <p className="mt-2 text-xs">Receive occasional offers and new product updates. Order and account emails are separate.</p>
   {value?<label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={value.subscribed} disabled={busy||preview} onChange={e=>void save(e.target.checked)}/> Promotional emails</label>:!error&&<p className="mt-3 text-xs">Loading preferences…</p>}
   {value&&!value.campaignsEnabled&&<p className="mt-2 text-xs">Marketing emails are not active yet.</p>}
   {error&&<p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}{notice&&<p role="status" className="mt-2 text-xs">{notice}</p>}
 </section>;
}
