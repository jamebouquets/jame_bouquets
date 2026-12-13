import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,CalendarDays,ChevronLeft,ChevronRight,Users,PackageCheck,Bell} from 'lucide-react';
import type {Order,UserAccount} from '../types';
import {orderStatusLabel} from '../../shared/accountOrderRules';
import {indiaDay,inQueue,money,monthBounds,queues,totals,trend,type Selection,type Queue} from '../services/orderOverview';
import AppDownloadsCard from './AppDownloadsCard';

type Props={
 active:boolean;orders:Order[];customers:UserAccount[]|null;complaints:number;
 open:(filter:Selection)=>void;go:(tab:'customers'|'chatbot')=>void;
};
const panel='min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5';
const field='min-w-0 max-w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800';
const heading='text-base font-semibold tracking-tight';
const pretty=(day:string)=>new Date(day).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const monthName=(month:string)=>new Date(month+'-01').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'});
function change(current:number,previous:number){
 if(!previous)return current?'New activity':'No change';
 const pct=(current-previous)*100/previous;
 return (pct>0?'+':'')+pct.toLocaleString('en-IN',{maximumFractionDigits:1})+'%';
}
function Metric({label,value,detail,action}:{label:string;value:string|number;detail?:string;action?:()=>void}){
 const content=<><span className="flex items-center justify-between gap-1 text-xs text-slate-600">{label}{action&&<ArrowUpRight size={14}/>}</span>
  <strong className="mt-1 block break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</strong>
  {detail&&<span className="text-xs text-slate-600">{detail}</span>}</>;
 const style='w-full min-w-0 rounded-xl bg-slate-50 p-3 text-left';
 return action?<button type="button" onClick={action} className={style+' hover:bg-rose-50'}>{content}</button>:<div className={style}>{content}</div>
}
export default function BusinessDashboard({active,orders,customers,complaints,open,go}:Props){
 const [today,setToday]=useState(()=>indiaDay(Date.now()));
 useEffect(()=>{const timer=setInterval(()=>setToday(indiaDay(Date.now())),30000);return()=>clearInterval(timer)},[]);
 const now=today.slice(0,7),year=today.slice(0,4);
 const [chosen,setChosen]=useState(''),month=chosen||now;
 const [period,setPeriod]=useState('all'),[from,setFrom]=useState(year+'-01-01'),[to,setTo]=useState(today);
 const [metric,setMetric]=useState<'count'|'value'>('value');
 const rows=useMemo(()=>orders.map(order=>({order,day:indiaDay(order.createdAt)})).filter(r=>r.day),[orders]);
 const first=rows.reduce((day,r)=>r.day<day?r.day:day,today);
 const years=Array.from({length:Number(year)-Number(first.slice(0,4))+1},(_,i)=>String(Number(year)-i));
 const range=period==='all'?{from:first,to:today}:period==='custom'?{from,to}:{from:period+'-01-01',to:period+'-12-31'};
 const valid=!!range.from&&!!range.to&&range.from<=range.to&&range.from>='1000-01-01'&&
  (period!=='custom'||range.to<=today);
 const within=(span:{from:string;to:string})=>rows.filter(r=>r.day>=span.from&&r.day<=span.to).map(r=>r.order);
 const work=(queue:Queue)=>orders.filter(o=>inQueue(o,queue)).length;
 const daily={from:today,to:today};
 const todayOrders=active?within(daily):[];
 const selected=monthBounds(month),prior=monthBounds(month,-1);
 if(month===now){
  selected.to=today;
  prior.to=[prior.to,prior.from.slice(0,8)+today.slice(8)].sort()[0];
 }
 const monthly=totals(active?within(selected):[]),before=totals(active?within(prior):[]);
 const summary=totals(active&&valid?within(range):[]);
 const points=useMemo(()=>active&&valid?trend(rows,range.from,range.to):[],[rows,range.from,range.to,valid,active]);
 if(!active)return null;
 const max=Math.max(1,...points.map(p=>p[metric]));
 const alerts:Queue[]=['quotes','reviews','unpaid','refunds','issues'];
 const openMonth=(status?:Order['status'])=>open({...selected,queue:'priced',status});
 return <div className="space-y-5">
  <div className="grid gap-5 xl:grid-cols-2">
   <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-2">
     <h2 className={heading}>Today’s order details</h2>
     <span className="flex items-center gap-1 text-xs text-slate-500"><CalendarDays size={14}/>{pretty(today)} IST</span>
    </div>
    <button className="my-4 flex w-full items-center justify-between gap-3 rounded-xl bg-[#530e2a] p-4 text-left text-white" onClick={()=>open({...daily,queue:'priced'})}>
     <span><span className="block text-xs">Orders placed today</span><strong className="text-3xl">{totals(todayOrders).count}</strong></span>
     <span className="text-right text-xs">
      <span className="mb-1 block">{todayOrders.filter(o=>inQueue(o,'pending')).length} new or pending</span>
      <span className="flex items-center justify-end gap-1">View orders <ArrowUpRight size={16}/></span>
     </span>
    </button>
    <p className="mb-2 text-xs text-slate-600">Open work across all dates, including earlier orders</p>
    <div className="grid grid-cols-2 gap-2">
     {(['pending','prepare','preparing','ship'] as Queue[]).map(queue=><div key={queue}><Metric label={queues[queue]} value={work(queue)} detail={todayOrders.filter(o=>inQueue(o,queue)).length+' placed today'} action={()=>open({queue})}/></div>)}
    </div>
   </section>
   <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-2">
     <h2 className={heading}>Monthly order details</h2>
     <div className="flex items-center gap-1">
      <button className="p-1" aria-label="Previous month" disabled={month==="1000-01"} onClick={()=>setChosen(prior.from.slice(0,7))}><ChevronLeft size={17}/></button>
      <input type="month" aria-label="Reporting month" className={field+" w-36"} min="1000-01" max={now} value={month} onChange={e=>{const m=e.target.value;if(m>="1000-01"&&m<=now)setChosen(m)}}/>
      <button className="p-1 disabled:opacity-30" aria-label="Next month" disabled={month>=now} onClick={()=>setChosen(monthBounds(month,1).from.slice(0,7))}><ChevronRight size={17}/></button>
     </div>
    </div>
    <p className="my-3 text-xs text-slate-500">{month===now?'Month to date compared with '+pretty(prior.from)+' – '+pretty(prior.to):monthName(month)+' compared with '+monthName(prior.from.slice(0,7))}</p>
    <div className="grid grid-cols-2 gap-2">
     <Metric label="Orders" value={monthly.count} detail={change(monthly.count,before.count)+' · was '+before.count} action={()=>openMonth()}/>
     <Metric label="Order value" value={money(monthly.value)} detail={change(monthly.value,before.value)+' · was '+money(before.value)}/>
     <Metric label="Delivered" value={monthly.delivered} action={()=>openMonth('Delivered')}/>
     <Metric label="Cancelled" value={monthly.cancelled} action={()=>openMonth('Cancelled')}/>
    </div>
    <p className="mt-3 text-xs text-slate-500">Verified payments on these orders <strong>{money(monthly.paid)}</strong></p>
   </section>
  </div>
  <section className={panel}>
   <h2 className={heading+' flex items-center gap-2'}><Bell size={17}/>Needs attention <span className="text-xs font-normal text-slate-500">All dates</span></h2>
   <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
    {[...alerts.map(queue=>({label:queues[queue],count:work(queue),click:()=>open({queue})})),{label:'New complaints',count:complaints,click:()=>go('chatbot')}].map(a=>
     <button key={a.label} onClick={a.click} className={'flex items-center justify-between gap-1 rounded-lg border px-3 py-3 text-left text-xs hover:underline '+(a.count?'border-amber-200 bg-amber-50 text-amber-950':'border-slate-100 text-slate-600')}>
      {a.label}<strong className="text-base">{a.count}</strong>
     </button>)}
   </div>
  </section>
  <section className={panel+' space-y-5'}>
   <div className="flex flex-wrap items-center justify-between gap-3">
    <h2 className={heading}>Business overview</h2>
    <div className="flex flex-wrap items-center gap-2 text-xs">
     <select aria-label="Overview period" className={field} value={period} onChange={e=>setPeriod(e.target.value)}>
      <option value="all">All time</option>{years.map(y=><option key={y}>{y}</option>)}<option value="custom">Custom dates</option>
     </select>
     {period==='custom'&&<><label>From <input className={field} type="date" max={today} value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label>To <input className={field} type="date" max={today} min={from} value={to} onChange={e=>setTo(e.target.value)}/></label></>}
    </div>
   </div>
   {!valid?<p role="alert">Choose a valid start and end date.</p>:<>
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
     <Metric label="Total orders" value={summary.count} action={()=>open({...range,queue:'priced'})}/>
     <Metric label="Order value" value={money(summary.value)}/>
     <Metric label="Verified payments" value={money(summary.paid)}/>
     <Metric label="Delivered" value={summary.delivered} action={()=>open({...range,queue:'priced',status:'Delivered'})}/>
    </div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
     <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Order trend</h3>
       <div className="flex rounded-lg bg-slate-100 p-1">{(['value','count'] as const).map(m=><button key={m} aria-pressed={metric===m} className="rounded-md px-3 py-1 text-xs aria-pressed:bg-white aria-pressed:shadow-sm" onClick={()=>setMetric(m)}>{m==='value'?'Order value':'Orders'}</button>)}</div>
      </div>
      {summary.count?<div className="flex gap-1 overflow-x-auto pt-4 pb-2">
       {points.map(p=>{
        const label=p.key.length===4?p.key:p.key.length===7?monthName(p.key):pretty(p.key);
        const value=metric==='value'?money(p.value):String(p.count);
        const span=p.key.length===4?{from:p.key+'-01-01',to:p.key+'-12-31'}:p.key.length===7?monthBounds(p.key):{from:p.key,to:p.key};
        return <button key={p.key} title={label+' · '+value} aria-label={label+' · '+value+' · View orders'} className="group flex min-w-max flex-1 flex-col items-center justify-end text-[10px]" onClick={()=>open({queue:'priced',from:span.from<range.from?range.from:span.from,to:span.to>range.to?range.to:span.to})}>
         <span className="mb-1 min-w-12 whitespace-nowrap px-1 font-medium">{value}</span>
         <span className="flex h-32 w-full items-end justify-center border-b border-slate-200 bg-[linear-gradient(to_bottom,#eff2f6_1px,transparent_1px)] bg-[length:100%_25%]">
          <span className="w-3/5 max-w-12 rounded-t-md bg-[#70173b] group-hover:bg-[#a74964]" style={{height:p[metric]/max*100+'%',minHeight:p[metric]?3:0}}/>
         </span>
         <span className="mt-2 text-slate-600">{p.key.length===10?label.split(' ').slice(0,2).join(' '):label}</span>
        </button>
       })}
      </div>:<p className="py-12 text-center text-sm text-slate-500">No priced orders in this period.</p>}
     </div>
     <div><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><PackageCheck size={16}/>Current order status</h3>
      <div className="max-h-56 space-y-3 overflow-y-auto">{Array.from(summary.statuses).sort((a,b)=>b[1]-a[1]).map(([status,n])=>
       <button key={status} className="block w-full text-xs hover:underline" onClick={()=>open({...range,queue:'priced',status})}>
        <span className="flex justify-between">{orderStatusLabel(status)}<strong>{n}</strong></span>
        <span className="mt-1.5 block h-2 rounded bg-slate-100"><span className="block h-full rounded bg-teal-700" style={{width:n/summary.count*100+'%'}}/></span>
       </button>)}</div>
     </div>
    </div>
    <p className="border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">Reports use order placement dates in IST. Counts include cancellations and exclude unquoted enquiries. Order value includes finalized quotes and fees, excluding cancelled and refunded orders. Verified payments use the same order dates.</p>
   </>}
  </section>
  <div className="grid gap-5 md:grid-cols-2">
   <section className={panel}>
    <button onClick={()=>go('customers')} className="flex w-full items-center justify-between text-sm font-semibold"><span className="flex items-center gap-2"><Users size={17}/>Total registered customers</span><ArrowUpRight size={17}/></button>
    <p className="mt-3 text-3xl font-semibold">{customers?.length??'—'}</p>
    <p className="mt-2 text-xs text-slate-500">{customers?customers.filter(c=>indiaDay(c.createdAt).startsWith(month)).length+' joined in '+monthName(month):'Customer total unavailable'}</p>
   </section>
   <AppDownloadsCard/>
  </div>
 </div>
}
