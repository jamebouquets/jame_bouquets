import {useState} from 'react';
import type {Coupon} from '../types';
import {apiUpdateCouponExpiries,apiGetCoupons} from '../services/api';
import {MAX_EXPIRY_EDITS} from '../../shared/couponExpiry';
export default function CouponExpiryEditor({coupons,onUpdated,onRefresh}:{coupons:Coupon[];onUpdated:(rows:Coupon[])=>void;onRefresh:(rows:Coupon[])=>void}){
 const [dates,setDates]=useState<Record<string,string>>({}),[selected,setSelected]=useState<string[]>([]),[bulk,setBulk]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const eligible=coupons.filter(c=>c.singleUse&&c.active&&!c.redeemedAt);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const active=selected.filter(id=>eligible.some(c=>c.id===id));
 const pending=eligible.filter(c=>dates[c.id]&&dates[c.id]!==c.expiresAt);
 async function save(edits:{id:string;expiresAt:string}[]){
  if(busy||!edits.length)return;setBusy(true);setError('');setMessage('');
  try{const rows=await apiUpdateCouponExpiries(edits);onUpdated(rows);setDates(old=>{const next={...old};for(const row of rows)delete next[row.id];return next;});setMessage(rows.length+' expiry date(s) updated.');}
  catch(e){setError(e instanceof Error?e.message:'Unable to update expiry dates.');}finally{setBusy(false);}
 }
 async function refresh(){if(busy)return;setBusy(true);setError('');try{const r=await apiGetCoupons();if(!r.connected)throw Error('Could not refresh coupons.');onRefresh(r.coupons);setMessage('Coupon list refreshed.');}catch(e){setError(e instanceof Error?e.message:'Refresh failed.');}finally{setBusy(false);}}
 return <details className="mb-4 rounded-xl border border-stone-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-rose-700">Manage individual expiry dates</summary>
 <p className="mt-2 text-xs text-stone-500">Change dates for unused active single-use codes, including expired codes. Redeemed and deactivated keys stay locked.</p>
 <div className="my-3 flex flex-wrap items-center gap-2"><button type="button" disabled={busy} onClick={()=>setSelected(eligible.slice(0,MAX_EXPIRY_EDITS).map(c=>c.id))} className="rounded border px-3 py-2 text-xs">Select up to 100</button><button type="button" onClick={()=>setSelected([])} className="rounded border px-3 py-2 text-xs">Clear selection</button><button type="button" disabled={busy} onClick={()=>void refresh()} className="rounded border px-3 py-2 text-xs">Refresh statuses</button></div>
 <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void save(active.map(id=>({id,expiresAt:bulk})));}}><label className="text-xs">New expiry for selected codes<input required type="date" min={today} value={bulk} onChange={e=>setBulk(e.target.value)} className="block rounded border px-2 py-2"/></label><button type="submit" disabled={busy||!active.length||active.length>MAX_EXPIRY_EDITS} className="rounded bg-stone-900 px-3 py-2 text-xs text-white disabled:opacity-40">Update {active.length} selected</button></form>
 <div className="mt-3 max-h-96 overflow-auto divide-y">{eligible.length===0?<p className="py-3 text-xs text-stone-500">No editable single-use coupons.</p>:eligible.map(c=><div key={c.id} className="flex flex-wrap items-center gap-2 py-2"><input type="checkbox" aria-label={'Select '+c.code} checked={active.includes(c.id)} disabled={busy||(!active.includes(c.id)&&active.length>=MAX_EXPIRY_EDITS)} onChange={e=>setSelected(old=>e.target.checked?[...old,c.id]:old.filter(id=>id!==c.id))}/><div className="min-w-0 flex-1"><p className="break-all font-mono text-xs font-semibold">{c.code}</p><p className="text-[10px] text-stone-500">{c.expiresAt<today?'Expired · ':''}Current: {c.expiresAt}</p></div><input aria-label={'Expiry for '+c.code} type="date" min={today} value={dates[c.id]??c.expiresAt} onChange={e=>setDates(old=>({...old,[c.id]:e.target.value}))} className="rounded border px-2 py-1 text-xs"/><button type="button" disabled={busy||!dates[c.id]||dates[c.id]<today||dates[c.id]===c.expiresAt} onClick={()=>void save([{id:c.id,expiresAt:dates[c.id]}])} className="rounded border px-2 py-1 text-xs disabled:opacity-40">Save</button></div>)}</div>
 <button type="button" disabled={busy||!pending.length||pending.length>MAX_EXPIRY_EDITS||pending.some(c=>dates[c.id]<today)} onClick={()=>void save(pending.map(c=>({id:c.id,expiresAt:dates[c.id]})))} className="mt-3 rounded bg-stone-900 px-3 py-2 text-xs text-white disabled:opacity-40">Save {pending.length} individual changes</button>
 {message&&<p role="status" className="mt-2 text-xs text-emerald-700">{message}</p>}{error&&<p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
 </details>;
}
