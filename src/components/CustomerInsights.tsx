import {useMemo,useState} from 'react';
import {ArrowLeft,ChevronRight,Filter,RefreshCw,Search} from 'lucide-react';
import type {Order,UserAccount} from '../types';
import {currentBadges,type VipBadgeVersion} from '../../shared/vipBadges';
import {accountBanned,orderStatusLabel} from '../../shared/accountOrderRules';
import {categories,customerDirectory,findCustomers,sorts,type Category,type CustomerRecord,type Filters} from '../services/customerDirectory';
import {indiaDay,isPriced,money} from '../services/orderOverview';
import CustomerAccountControls from './CustomerAccountControls';
import SheetSyncButton from './SheetSyncButton';

type Props={customers:UserAccount[];orders:Order[];versions:VipBadgeVersion[];refresh:()=>void;refreshing:boolean;
 onViewOrder:(o:Order)=>void;onCustomerChanged:(id:string,user:UserAccount|null)=>void};
const defaults:Filters={query:'',from:'',to:'',date:'joined',opted:false,sort:'joined'};
const notes:Partial<Record<Category,string>>={
 all:'Registered accounts. Guest and unlinked orders are listed separately.',
 inactive:'Last order at least 60 days ago, with no open orders or enquiries.',
 never:'No priced order yet. Unquoted enquiries are listed separately in each profile.',
 active:'Placed an order in the last 60 days.',recent:'Registered in the last 30 days.',
 repeat:'At least two delivered orders excluding refunds.',offers:'Recorded email opt-ins. Check Brevo suppression before sending offers.',
 guests:'One record per order without a matching account. These records are excluded from customer totals.',
 restricted:'Banned accounts, pending deletions and reward restrictions.'
};
const button='inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 disabled:opacity-40';
const field='min-w-0 max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs';
const card='rounded-2xl border border-slate-200 bg-white p-4 sm:p-5';
const date=(day:string)=>day?new Date(day).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'—';
const size=25;
function Pages({page,total,set}:{page:number;total:number;set:(n:number)=>void}){
 return <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-slate-600">
  <span>{total?page*size+1:0}–{Math.min(total,(page+1)*size)} of {total}</span>
  {total>size&&<div className="flex gap-2"><button className={button} disabled={!page} onClick={()=>set(page-1)}>Previous</button>
   <button className={button} disabled={(page+1)*size>=total} onClick={()=>set(page+1)}>Next</button></div>}
 </div>
}
function CustomerProfile({row,onViewOrder,onCustomerChanged}:{row:CustomerRecord}&Pick<Props,'onViewOrder'|'onCustomerChanged'>){
 const [limit,setLimit]=useState(15);
 const {user,stats,membership}=row;
 const addresses=[user?.address,...(user?.addresses??[]),...(user?.savedDeliveryAddresses??[]).map(a=>
  [a.label,a.fullName,a.deliveryAddress,a.city,a.pincode,a.phone].filter(Boolean).join(' · '))].filter(Boolean);
 return <div className="space-y-4">
  <section className={card+' break-words'}>
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div><h2 className="text-xl font-semibold">{row.name}</h2><p className="text-xs text-slate-500">{user?.customerId||user?.id||'Guest or unlinked order'}</p></div>
    {membership&&<div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-[#650c2c]">
     {membership.badge.iconUrl&&<img alt="" src={membership.badge.iconUrl} className="size-8 object-contain"/>}
     <span className="min-w-0"><strong>{membership.badge.rank}</strong>
      {membership.badge.nextRank&&<span className="block text-xs">{membership.badge.completed} / {membership.badge.nextOrders} for {membership.badge.nextRank}</span>}</span>
    </div>}
   </div>
   <dl className="my-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
    {Object.entries({'Email':row.email,'Phone':row.phone,'Alternative phone':user?.alternativePhone,
     'Account':user&&(accountBanned(user.bannedUntil)?'Banned':user.accountDeletion?'Deletion pending':'Active'),'Registered':user&&date(row.joined),'Birthday':user?.birthDate,'Last order':date(row.lastDay),
     'Email verification':user?.isVerified===undefined?'':user.isVerified?'Verified':'Unverified',
     'Offer preference':user&&(row.opted?'Opt-in recorded':user.marketingPreference?.resubscribeRequestedAt?'Resubscription pending':'No active opt-in'),
     'Reward restriction':user?.rewardRestriction?.reason,'Deletion scheduled':user?.accountDeletion&&date(indiaDay(user.accountDeletion.dueAt))
    }).map(([label,value])=>value&&<div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 [overflow-wrap:anywhere]">{value}</dd></div>)}
   </dl>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
    {Object.entries({'Orders':stats.count,'Open incl. enquiries':row.open,'Delivered':stats.delivered,'Cancelled':stats.cancelled,'Delivered value':money(row.deliveredValue),'Verified payments':money(stats.paid)}).map(([label,value])=>
     <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><strong className="block pt-1 text-lg">{value}</strong></div>)}
   </div>
   {addresses.length>0&&<details className="mt-4 text-xs"><summary className="cursor-pointer font-semibold">Saved addresses</summary>
    {Array.from(new Set(addresses)).map(a=><p key={a} className="mt-2">{a}</p>)}</details>}
   {user?.id&&<details className="mt-4 text-xs"><summary className="cursor-pointer font-semibold">Account management</summary>
    <CustomerAccountControls user={user} onChanged={onCustomerChanged}/></details>}
  </section>
  <section className={card}>
   <h3 className="mb-3 text-sm font-semibold">Orders and enquiries ({row.orders.length})</h3>
   {!row.orders.length&&<p className="text-xs text-slate-500">No order history.</p>}
   {row.orders.slice(0,limit).map(o=><button key={o.id} className="grid w-full grid-cols-[1fr_auto] items-center gap-2 border-t border-slate-100 py-3 text-left text-xs hover:bg-slate-50 sm:grid-cols-[1fr_1fr_1fr_auto]" onClick={()=>onViewOrder(o)}>
    <span className="font-semibold">{o.orderNumber}</span><span>{date(indiaDay(o.createdAt))}</span>
    <span>{o.orderType==='Custom'?'Custom · ':''}{orderStatusLabel(o.status)}</span>
    <span>{isPriced(o)?money(o.customDetails?.finalPrice??o.totalAmount):'Unquoted'}</span>
   </button>)}
   {row.orders.length>limit&&<button className={button} onClick={()=>setLimit(n=>n+15)}>Show older orders</button>}
  </section>
 </div>
}

export default function CustomerInsights({customers,orders,versions,refresh,refreshing,onViewOrder,onCustomerChanged}:Props){
 const [category,setCategory]=useState<Category|null>(null),[badge,setBadge]=useState<string>();
 const [selected,select]=useState<string>(),[page,setPage]=useState(0),[filters,setFilters]=useState(false);
 const [f,set]=useState(defaults);
 const rows=useMemo(()=>customerDirectory(customers,orders,versions,Date.now()),[customers,orders,versions]);
 const badges=useMemo(()=>currentBadges(versions.at(-1)).sort((a,b)=>a.orders-b.orders),[versions]);
 const active=selected?rows.find(r=>r.key===selected):undefined;
 const rule=badges.find(r=>r.id===badge);
 const visible=useMemo(()=>category&&!selected?findCustomers(rows,category,badge,f):[],[rows,category,badge,f,selected]);
 const current=Math.min(page,Math.max(0,Math.ceil(visible.length/size)-1));
 const picking=category==='vip'&&badge===undefined;
 const update=(patch:Partial<Filters>)=>{set(old=>({...old,...patch}));setPage(0)};
 function navigate(next:Category|null,id?:string){
  top();select(undefined);setCategory(next);setBadge(id);setPage(0);setFilters(false);
  set({...defaults,date:next==='inactive'||next==='guests'?'lastDay':'joined',sort:next==='inactive'?'oldest':next==='guests'?'recent':'joined'});
 }
 function top(){window.scrollTo(0,0)}
 function back(){
  if(selected)select(undefined);
  else if(badge!==undefined)navigate('vip');
  else navigate(null);
  top();
 }
 const title=selected?'Customer profile':rule?.rank||(category?categories[category]:'Customer groups');
 const applied=[f.from&&'From '+f.from,f.to&&'To '+f.to,f.opted&&'Email opt-ins'].filter(Boolean);
 return <div className="space-y-4 text-sm text-slate-800">
  <div className="flex flex-wrap items-center gap-2">
   {category&&<button className={button} onClick={back}><ArrowLeft size={15}/>Back</button>}
   <h2 className="mr-auto break-words font-semibold">{title}</h2>
   <button className={button} disabled={refreshing} onClick={refresh} aria-label="Refresh customers"><RefreshCw size={15} className={refreshing?'animate-spin':''}/>Refresh</button>
  </div>
  {selected?active?<CustomerProfile row={active} onViewOrder={onViewOrder} onCustomerChanged={(id,u)=>{onCustomerChanged(id,u);if(!u)select(undefined)}}/>:<p>Record no longer available.</p>
   :!category?<><div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
    {(Object.keys(categories) as Category[]).map(key=><button key={key} onClick={()=>navigate(key)}
      className={card+' text-left transition hover:border-rose-300 hover:shadow-sm '+(key==='all'?'!border-[#530e2a] !bg-[#530e2a] text-white':'')}>
      <span className="block text-xs font-medium">{categories[key]}</span>
      <strong className="mt-2 block text-2xl font-semibold tabular-nums">{rows.filter(r=>r.tags.includes(key)).length.toLocaleString('en-IN')}</strong>
    </button>)}
   </div>
   <p className="text-xs text-slate-500">Groups can overlap. Totals count registered accounts. Inactive customers have no open work and last ordered at least 60 days ago.</p>
   <SheetSyncButton kind="users"/></>
   :picking?<><p className="text-xs text-slate-600">VIP totals count earned badges. Starter badges are shown separately. Paused badges retain existing holders.</p>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
     {badges.map(b=>{
      const count=rows.filter(r=>r.membership?.ruleId===b.id).length;
      if(!b.active&&!count)return null;
      return <button key={b.id} className={card+' break-words text-left hover:border-rose-300'} onClick={()=>navigate('vip',b.id)}>
       {b.iconUrl&&<img src={b.iconUrl} alt="" loading="lazy" className="mb-2 size-8 object-contain"/>}
       <span className="text-xs">{b.rank}{!b.orders?' · Starter':''}{!b.active?' · Paused':''}</span>
       <strong className="mt-2 block text-2xl">{count}</strong>
      </button>
     })}
    </div>
    {!badges.some(b=>b.active||rows.some(r=>r.membership?.ruleId===b.id))&&<p>No badges configured. Add one in Rewards.</p>}</>
   :<section className={card}>
    {notes[category]&&<p className="mb-3 text-xs text-slate-500">{notes[category]}</p>}
    {(category==='inactive'||(f.opted&&category!=='offers'))&&<p className="mb-3 text-xs text-slate-500">Email opt-ins reflect saved preferences. Check Brevo suppression before sending offers.</p>}
    <div className="flex flex-wrap items-center gap-2">
     <label className={field+' flex flex-1 basis-56 items-center gap-2 focus-within:ring-1'}><Search size={15}/>
      <input type="search" aria-label="Search customers" className="min-w-0 flex-1 outline-none" placeholder="Name, email, phone, ID or city" value={f.query} onChange={e=>update({query:e.target.value})}/></label>
     <select aria-label="Sort customers" className={field} value={f.sort} onChange={e=>update({sort:e.target.value as Filters['sort']})}>
      {Object.entries(sorts).map(([k,v])=><option key={k} value={k}>{v}</option>)}
     </select>
     <button aria-label="Customer filters" aria-expanded={filters} className={button} onClick={()=>setFilters(v=>!v)}><Filter size={15}/>{applied.length||''}</button>
     {(applied.length>0||f.query)&&<button className={button} onClick={()=>navigate(category,badge)}>Clear</button>}
    </div>
    {filters&&<div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
     <select className={field} aria-label="Filter date" value={f.date} onChange={e=>update({date:e.target.value as Filters['date']})}>
      <option value="joined">Registration</option><option value="lastDay">Last order</option></select>
     <label>From <input type="date" className={field} max={f.to||undefined} value={f.from} onChange={e=>update({from:e.target.value})}/></label>
     <label>To <input type="date" className={field} min={f.from||undefined} value={f.to} onChange={e=>update({to:e.target.value})}/></label>
     {category!=='guests'&&<label><input type="checkbox" checked={f.opted} onChange={e=>update({opted:e.target.checked})}/> Email opt-ins only</label>}
    </div>}
    {!filters&&applied.length>0&&<p className="mt-2 text-xs">{applied.join(' · ')}</p>}
    <Pages page={current} set={n=>{setPage(n);top()}} total={visible.length}/>
    {f.from&&f.to&&f.from>f.to?<p role="alert">Check your date range.</p>:!visible.length&&<p className="py-8 text-center text-slate-500">No matching records.</p>}
    {visible.slice(current*size,(current+1)*size).map(r=><button key={r.key} onClick={()=>{select(r.key);top()}}
     className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t border-slate-100 py-3 text-left text-xs hover:bg-rose-50/60 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)_auto]">
     <span className="min-w-0"><strong className="block truncate text-sm font-medium">{r.name}</strong><span className="break-all text-slate-500">{r.user?.customerId||r.user?.id||r.orders[0]?.orderNumber}</span></span>
     <span className="col-start-1 min-w-0 break-all lg:col-auto">{r.email||r.phone||'No email'}{r.user&&<span className="block text-[11px] text-slate-500">{r.opted?'Opt-in recorded':'No active opt-in'}</span>}</span>
     <span className="col-start-1 text-slate-600 lg:col-auto">{category==='never'?'Joined '+date(r.joined):category==='inactive'?'Last ordered '+date(r.lastDay):category==='open'?r.open+' open':category==='quotes'?r.quotes+' unquoted':r.stats.count+' orders · '+money(r.deliveredValue)+' delivered'}</span>
     <ChevronRight size={16} className="col-start-2 row-start-1 text-slate-400 lg:col-auto lg:row-auto"/>
    </button>)}
    {visible.length>size&&<Pages page={current} total={visible.length} set={n=>{setPage(n);top()}}/>}
   </section>}
 </div>
}
