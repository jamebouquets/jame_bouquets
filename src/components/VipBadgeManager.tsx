import {useEffect,useState} from 'react';
import {DEFAULT_VIP_BADGES,type VipBadgeRule} from '../../shared/vipBadges';
import {apiGetVipBadgeRules,apiSaveVipBadgeRules} from '../services/api';
import RewardImage from './RewardImage';
export default function VipBadgeManager(){
 const [rules,setRules]=useState<VipBadgeRule[]>(DEFAULT_VIP_BADGES),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 useEffect(()=>{apiGetVipBadgeRules().then(r=>{setRules(r.rules);setReady(true)}).catch(e=>setError(e.message||'Unable to load badges'));},[]);
 const patch=(rank:string,changes:Partial<VipBadgeRule>)=>setRules(rs=>rs.map(r=>r.rank===rank?{...r,...changes}:r));
 return <details className="rounded-xl border bg-white">
 <summary className="cursor-pointer p-4 text-sm font-semibold">VIP membership badges <span className="float-right text-xs font-normal">{rules.filter(r=>r.active&&r.rank!=='None').length} active</span></summary>
 <p className="px-4 pb-2 text-xs text-stone-600">Set delivered orders for each rank. Customers display their highest earned badge.</p>
 <form className="px-4 pb-4 text-xs" onSubmit={async e=>{e.preventDefault();if(busy||!ready)return;setBusy(true);setError('');setNotice('');try{const r=await apiSaveVipBadgeRules(rules);setRules(r.rules);setNotice('VIP badges published.');}catch(e){setError(e instanceof Error?e.message:'Unable to save badges');}finally{setBusy(false);}}}>
 <fieldset disabled={!ready||busy} className="divide-y mb-3">
 {rules.map(r=><div key={r.rank} className="grid grid-cols-[1fr_4.5rem_1fr] items-center gap-2 py-1.5">
  <label><input type="checkbox" disabled={r.rank==='None'} checked={r.active} onChange={e=>patch(r.rank,{active:e.target.checked})}/> {r.rank}</label>
  <input aria-label={r.rank+' delivered orders'} type="number" min={r.rank==='None'?0:1} max={10000} required disabled={r.rank==='None'} value={r.orders} className="w-full border rounded px-2 py-1" onChange={e=>patch(r.rank,{orders:Number(e.target.value)})}/>
  <RewardImage label="Icon" value={r.iconUrl||''} onChange={iconUrl=>patch(r.rank,{iconUrl})}/>
 </div>)}
 </fieldset>
 <button disabled={!ready||busy} className="bg-[#400719] text-[#FFF7EF] px-4 py-2 rounded disabled:opacity-50">Publish VIP badges</button></form>{error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}</details>;
}
