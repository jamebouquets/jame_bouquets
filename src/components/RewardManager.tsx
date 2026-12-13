import RewardRestrictions from './RewardRestrictions';
import {useEffect,useState} from 'react';
import VipBadgeManager from './VipBadgeManager';
import type {RibbonBouquet} from '../types';
import {apiGetRewardPrograms,apiPublishRewards} from '../services/api';
import {hasProductSizes,normalizeProductSizes,PRODUCT_SIZE_LABELS} from '../../shared/productSizes';
import type {RewardVersion} from '../../shared/rewards';
import RewardImage from './RewardImage';
import type {MilestoneMode} from '../../shared/rewards';
type Draft={key:string;mode:MilestoneMode;amount:number;id?:string;orders:number;minimum:number;productId:string;size:string;title:string;worth:number;imageUrl:string;bannerUrl:string;active:boolean};
const fresh=(orders:number):Draft=>({key:crypto.randomUUID(),mode:"orders",amount:0,orders,minimum:149,productId:'',size:'',title:'',worth:0,imageUrl:'',bannerUrl:'',active:true});
const field='block w-full rounded border p-2 text-xs';
const btn='rounded border px-3 py-2 text-xs disabled:opacity-50';
export default function RewardManager({products,onOpenCustomers}:{products:RibbonBouquet[];onOpenCustomers:(filter:'all'|'restricted')=>void}){
 const [tiers,setTiers]=useState<Draft[]>([]),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const fromVersion=(v?:RewardVersion):Draft[]=>(v?.tiers||[]).map(t=>({key:t.id,mode:t.mode??"orders",amount:t.amount??0,id:t.id,orders:t.orders,minimum:t.minimum,productId:t.productId,size:t.size||'',title:t.title,worth:t.worth??0,imageUrl:t.imageUrl||'',bannerUrl:t.bannerUrl||'',active:t.active!==false}));
 useEffect(()=>{apiGetRewardPrograms().then(r=>{setTiers(fromVersion(r.versions.at(-1)));setReady(true)}).catch(e=>setError(e.message))},[]);
 const options=(id:string)=>{const p=products.find(p=>p.id===id);return p&&hasProductSizes(p)?normalizeProductSizes(p).filter(v=>v.available):[]};
 const patch=(i:number,p:Partial<Draft>)=>setTiers(v=>v.map((t,j)=>i===j?{...t,...p}:t));
 return <div className="space-y-3">
  <RewardRestrictions onOpen={onOpenCustomers}/>
  <VipBadgeManager/>
  <details className="rounded-xl border bg-white">
   <summary className="cursor-pointer p-4 text-sm font-semibold">Milestone rewards <span className="float-right text-xs font-normal">{tiers.length} / 12</span></summary>
   <p className="px-4 pb-3 text-xs text-stone-600">Only verified, delivered standard orders count. Spending excludes discounts and fees. Both requires both targets. Earned gifts are retained.</p>
   <form className="space-y-3 px-4 pb-4 text-xs" onInvalidCapture={e=>{const row=(e.target as HTMLElement).closest('details');if(row)row.open=true}}
    onSubmit={async e=>{
     e.preventDefault();
     if(busy||!ready||!confirm(tiers.length?'Publish reward changes?':'Publish an empty reward programme? Previously earned gifts will be retained.'))return;
     setBusy(true);setError('');setNotice('');
     try{
      const rows=tiers.map(({key,...row})=>row);
      if(rows.every(t=>t.mode==='orders'))rows.sort((a,b)=>a.orders-b.orders);
      const r=await apiPublishRewards(rows);
      setTiers(fromVersion(r.version));setNotice('Programme published.');
     }catch(e){setError(e instanceof Error?e.message:'Unable to publish')}
     finally{setBusy(false)}
    }}>
    {!tiers.length&&ready&&<p>No milestones configured.</p>}
    <fieldset disabled={busy||!ready} className="min-w-0 divide-y">
     {tiers.map((t,i)=>{
      const product=products.find(p=>p.id===t.productId);
      const sizes=options(t.productId);
      const image=t.imageUrl||sizes.find(s=>s.size===t.size)?.images?.[0]||product?.imageUrl;
      const target=[t.mode!=='amount'&&t.orders+' orders',t.mode!=='orders'&&'₹'+t.amount.toLocaleString('en-IN')].filter(Boolean).join(' + ');
      return <details key={t.key} open={!t.id}>
       <summary className="cursor-pointer py-2">
        <span className="inline-flex w-[90%] items-center gap-2 align-middle">
         {image&&<img src={image} loading="lazy" alt="" className="size-8 object-contain"/>}
         <span className="min-w-0 flex-1 truncate font-medium">{t.title||product?.title||'Milestone '+(i+1)}{!t.active&&' (off)'}</span>
         <span className="text-right text-stone-600">{target}</span>
        </span>
       </summary>
       <div className="space-y-3 rounded-lg bg-stone-50 p-3 mb-2">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
         <label>Milestone based on<select className={field} value={t.mode} onChange={e=>patch(i,{mode:e.target.value as MilestoneMode})}>
          <option value="orders">Per order</option><option value="amount">Per amount</option><option value="both">Both</option>
         </select></label>
         {t.mode!=='amount'&&<label>Delivered orders<input type="number" required min={1} max={1000} className={field} value={t.orders||''} onChange={e=>patch(i,{orders:Number(e.target.value)})}/></label>}
         {t.mode!=='orders'&&<label>Total spend (₹)<input type="number" min={0.01} step="0.01" max={1e9} required className={field} value={t.amount||''} onChange={e=>patch(i,{amount:Number(e.target.value)})}/></label>}
         <label>Minimum per order (₹)<input type="number" min={0} step="0.01" max={1000000} required className={field} value={t.minimum} onChange={e=>patch(i,{minimum:Number(e.target.value)})}/></label>
         <label>Reward name<input className={field} maxLength={120} value={t.title} placeholder={product?.title} onChange={e=>patch(i,{title:e.target.value})}/></label>
         <label>Reward worth (₹)<input type="number" min={0} step="0.01" max={1000000} className={field} value={t.worth} onChange={e=>patch(i,{worth:Number(e.target.value)})}/></label>
         <label>Free gift<select required className={field} value={t.productId} onChange={e=>patch(i,{productId:e.target.value,size:'',imageUrl:''})}>
          <option value="">Choose product</option>{products.map(p=><option key={p.id} value={p.id}>{p.title} · stock {p.stockLeft??'not configured'}</option>)}
         </select></label>
         {sizes.length>0&&<label>Gift size<select required className={field} value={t.size} onChange={e=>patch(i,{size:e.target.value})}>
          <option value="">Choose size</option>{sizes.map(s=><option key={s.size} value={s.size}>{s.name||PRODUCT_SIZE_LABELS[s.size]}</option>)}
         </select></label>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
         <RewardImage label="Gift image" value={t.imageUrl} onChange={imageUrl=>patch(i,{imageUrl})}/>
         <RewardImage label="Banner" banner value={t.bannerUrl} onChange={bannerUrl=>patch(i,{bannerUrl})}/>
         {t.imageUrl&&<button type="button" className="underline" onClick={()=>patch(i,{imageUrl:''})}>Use product image</button>}
         <label><input type="checkbox" checked={t.active} onChange={e=>patch(i,{active:e.target.checked})}/> Active</label>
         <button type="button" className="ml-auto text-red-700" onClick={()=>{if(confirm('Remove this milestone?'))setTiers(v=>v.filter(row=>row.key!==t.key))}}>Remove</button>
        </div>
       </div>
      </details>
     })}
    </fieldset>
    <div className="flex gap-2 flex-wrap">
     <button type="button" className={btn} disabled={!ready||busy||tiers.length>=12} onClick={()=>setTiers(v=>[...v,fresh(Math.min(1000,Math.max(0,...v.map(t=>t.orders))+3))])}>Add milestone</button>
     <button type="button" className={btn} disabled={!ready||busy||!tiers.length} onClick={()=>{if(confirm('Remove all milestones from the next programme?'))setTiers([])}}>Clear all</button>
     <button disabled={!ready||busy} className="rounded bg-[#650c2c] px-4 py-2 text-white disabled:opacity-50">Publish programme</button>
    </div>
    {notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
   </form>
  </details>
 </div>
}
