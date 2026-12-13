import {useEffect,useState} from 'react';
import type {VipBadgeRule} from '../../shared/vipBadges';
import {apiGetVipBadgeRules,apiSaveVipBadgeRules} from '../services/api';
import RewardImage from './RewardImage';

type Draft=VipBadgeRule & {key:string};
const drafts=(rules:VipBadgeRule[]):Draft[]=>rules.map(r=>({...r,key:r.id??crypto.randomUUID()}));
const field='min-w-0 w-full border rounded px-2 py-1.5';
export default function VipBadgeManager(){
 const [rules,setRules]=useState<Draft[]>([]);
 const [revision,setRevision]=useState<string|null>(null);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 const [notice,setNotice]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  apiGetVipBadgeRules().then(r=>{
   setRules(drafts(r.rules));setRevision(r.revision);setReady(true);
  }).catch(e=>setError(e.message||'Unable to load badges'));
 },[]);
 function edit(next:Draft[]){
  setRules(next);setNotice('Unpublished changes');setError('');
 }
 function patch(key:string,changes:Partial<VipBadgeRule>){
  edit(rules.map(r=>r.key===key?{...r,...changes}:r));
 }
 function add(){
  const orders=Math.max(0,...rules.map(r=>r.orders))+1;
  edit([...rules,{key:crypto.randomUUID(),rank:'',active:true,orders:orders>10000?1:orders,iconUrl:''}]);
 }
 return <details className="rounded-xl border bg-white">
  <summary className="cursor-pointer p-4 text-sm font-semibold">VIP membership badges
   <span className="float-right text-xs font-normal">{rules.filter(r=>r.active).length} active</span>
  </summary>
  <p className="px-4 pb-2 text-xs text-stone-600">Use 0 delivered orders for a starter badge. Higher counts rank higher. Uncheck a badge to pause new awards.</p>
  <form className="px-4 pb-4 text-xs" onSubmit={async e=>{
   e.preventDefault();if(busy||!ready)return;
   setBusy(true);setError('');setNotice('');
   try{
    const result=await apiSaveVipBadgeRules(rules.map(({key,...rule})=>rule),revision);
    setRules(drafts(result.rules));setRevision(result.revision);setNotice('VIP badges published.');
   }catch(e){setError(e instanceof Error?e.message:'Unable to save badges');}
   finally{setBusy(false)}
  }}>
   <fieldset disabled={!ready||busy} className="min-w-0 divide-y mb-3">
    {rules.map((r,i)=><div key={r.key} className="grid grid-cols-[minmax(0,1fr)_5rem] sm:grid-cols-[minmax(0,1fr)_5rem_9rem_auto] items-center gap-2 py-2">
     <div className="flex gap-2 items-center">
      <input type="checkbox" aria-label={'Active badge '+(i+1)} checked={r.active} onChange={e=>patch(r.key,{active:e.target.checked})}/>
      <input className={field} aria-label={'Badge name '+(i+1)} placeholder="Badge name" required maxLength={40} autoFocus={!r.id} value={r.rank} onChange={e=>patch(r.key,{rank:e.target.value})}/>
     </div>
     <label className="flex items-center gap-1">
      <input aria-label={'Delivered orders for badge '+(i+1)} type="number" min={0} max={10000} required value={Number.isNaN(r.orders)?'':r.orders} className={field} onChange={e=>patch(r.key,{orders:e.target.valueAsNumber})}/>
     </label>
     <RewardImage label="Icon" value={r.iconUrl} onChange={iconUrl=>patch(r.key,{iconUrl})}/>
     <button type="button" className="text-red-700 py-1.5" aria-label={'Remove badge '+(r.rank||i+1)} onClick={()=>{
      if(!r.id||confirm('Remove '+r.rank+' when you publish? Members will display their next highest earned badge.'))edit(rules.filter(row=>row.key!==r.key));
     }}>Remove</button>
    </div>)}
    {ready&&!rules.length&&<p className="py-2">No VIP badges configured.</p>}
   </fieldset>
   <div className="flex flex-wrap gap-2">
    <button type="button" className="border rounded px-3 py-2" disabled={!ready||busy} onClick={add}>Add badge</button>
    <button type="submit" disabled={!ready||busy} className="bg-[#400719] text-[#FFF7EF] px-4 py-2 rounded disabled:opacity-50">{busy?'Publishing…':'Publish VIP badges'}</button>
   </div>
   {error&&<p role="alert" className="mt-2 text-red-700">{error}</p>}
   {notice&&<p role="status" className="mt-2">{notice}</p>}
  </form>
 </details>
}
