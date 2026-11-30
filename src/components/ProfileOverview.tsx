import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,ArrowRight,ShoppingBag,PackageCheck,Heart,Gift,Star,Flower2,Clock3} from 'lucide-react';
import type {Order,RibbonBouquet} from '../types';
import {apiGetProductReviews} from '../services/api';
import OptimizedProductImage from './OptimizedProductImage';

export type OverviewTab='My orders'|'Wishlist'|'My rewards';
type Props={name:string;orders:Order[]|null;products:RibbonBouquet[];wishlist:string[];recentlyViewed:string[];rewardCount:number|null;userId:string;onNavigate:(tab:OverviewTab)=>void;onReview:(id:string)=>void};
const money=(n:number)=>'₹'+Number(n).toLocaleString('en-IN');
const validDelivery=(o:Order)=>o.status==='Delivered'&&o.payment?.paymentStatus!=='Refunded'&&!['Approved','Refunded','Returned','Completed'].includes(o.returnRequest?.status||'');
export default function ProfileOverview({name,orders,products,wishlist,recentlyViewed,rewardCount,userId,onNavigate,onReview}:Props){
 const delivered=orders?.filter(validDelivery);
 const metrics=[
  {label:'Total orders',value:orders?.length,Icon:ShoppingBag,tab:'My orders' as const,tint:'rose'},
  {label:'Delivered',value:delivered?.length,Icon:PackageCheck,tab:'My orders' as const,tint:'sand'},
  {label:'Wishlist',value:wishlist.length,Icon:Heart,tab:'Wishlist' as const,tint:'rose'},
  {label:'Total rewards',value:rewardCount,Icon:Gift,tab:'My rewards' as const,tint:'sand'}
 ];
 const recent=useMemo(()=>recentlyViewed.map(id=>products.find(p=>p.id===id)).filter((p):p is RibbonBouquet=>Boolean(p)).slice(0,2),[products,recentlyViewed]);
 const recommended=useMemo(()=>{
  const preferred=new Set([...recent.map(p=>p.category),...products.filter(p=>wishlist.includes(p.id)).map(p=>p.category)]);
  const excluded=new Set(recent.map(p=>p.id));
  return products.filter(p=>p.inStock&&p.stockLeft!==0&&!excluded.has(p.id)).sort((a,b)=>Number(preferred.has(b.category))-Number(preferred.has(a.category))||Number(Boolean(b.featured))-Number(Boolean(a.featured))).slice(0,3);
 },[products,recent,wishlist]);
 const reviewCandidates=useMemo(()=>{
  const seen=new Set<string>();const candidates:{id:string;title:string;imageUrl:string}[]=[];
  for(const o of orders||[]){if(!validDelivery(o)||o.orderType==='Custom')continue;for(const item of o.items||[]){const p=item.bouquet;if(!p?.id||seen.has(p.id))continue;seen.add(p.id);candidates.push({id:p.id,title:p.title,imageUrl:p.imageUrl});if(candidates.length>=5)return candidates;}}
  return candidates;
 },[orders]);
 const [reviewState,setReviewState]=useState<{userId:string;key:string;rows:{id:string;title:string;imageUrl:string;reviewed:boolean;canReview:boolean}[];failed:boolean}|null>(null);
 const key=reviewCandidates.map(p=>p.id).join('|');
 useEffect(()=>{
  let cancelled=false;
  if(!reviewCandidates.length){setReviewState({userId,key,rows:[],failed:false});return;}
  Promise.allSettled(reviewCandidates.map(async p=>{const data=await apiGetProductReviews(p.id);return {...p,reviewed:data.hasReviewed,canReview:data.canReview};})).then(results=>{
   if(!cancelled)setReviewState({userId,key,rows:results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]),failed:results.some(r=>r.status==='rejected')});
  });
  return()=>{cancelled=true;};
 },[userId,key]);
 const reviewData=reviewState?.userId===userId&&reviewState.key===key?reviewState:null;
 const rows=reviewData?.rows.filter(r=>r.canReview||r.reviewed).slice(0,2)||[];
 return <div className="jb-profile-overview space-y-4">
  <div><p className="text-[10px] uppercase tracking-[.22em] text-[var(--jp-muted)]">Your account</p><h1 className="mt-1 text-2xl sm:text-3xl font-light tracking-tight text-[var(--jp-primary)]">Welcome, {name.trim().split(/\s+/)[0]||'Member'}.</h1><p className="mt-1 text-xs text-[var(--jp-muted)]">A little glimpse of your Jame Bouquets journey.</p></div>
  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{metrics.map(({label,value,Icon,tab,tint},i)=><button key={label} type="button" onClick={()=>onNavigate(tab)} className={'jb-profile-metric relative min-h-[126px] overflow-hidden rounded-xl p-3.5 text-left text-[var(--jp-primary)] transition-transform hover:-translate-y-0.5 '+(tint==='rose'?'bg-[var(--jp-metric-a)]':'bg-[var(--jp-metric-b)]')}>
    <span aria-hidden="true" className="absolute -right-5 -top-5 h-24 w-24 rounded-full border border-current opacity-[.10]"/><span aria-hidden="true" className="absolute right-1 top-1 h-16 w-16 rounded-full border border-current opacity-[.10]"/>
    <Icon aria-hidden="true" className={'absolute right-3 top-3 h-8 w-8 '+(i%2?'text-[var(--jp-accent)]':'text-[var(--jp-primary)]')} strokeWidth={1.2}/><span className="relative block text-[10px] font-medium leading-4 max-w-[76%]">{label}</span><span className="relative mt-5 block text-3xl font-light tabular-nums">{value??'—'}</span><ArrowUpRight aria-hidden="true" className="absolute right-3 bottom-3 h-3.5 w-3.5 opacity-65"/>
  </button>)}</div>
  <section><div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base font-medium text-[var(--jp-primary)]">Recommended for you</h2><a href="/all-products" className="flex shrink-0 items-center gap-1 text-[11px] text-[var(--jp-muted)] hover:underline">Explore <ArrowRight size={12}/></a></div>
  {recommended.length?<div className="grid gap-1.5 sm:grid-cols-2 2xl:grid-cols-3">{recommended.map(p=><a key={p.id} href={'/products/'+encodeURIComponent(p.id)} className="jb-profile-recommendation group flex min-w-0 items-center gap-2 rounded-lg p-1.5"><div className="jb-profile-thumb shrink-0 overflow-hidden rounded-full bg-[var(--jp-metric-b)]">{p.imageUrl?<OptimizedProductImage src={p.imageUrl} widthHint={120} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"/>:<Flower2 className="m-auto h-full text-[var(--jp-muted)]" strokeWidth={1}/>}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-[var(--jp-primary)]">{p.title}</p><p className="text-[11px] text-[var(--jp-muted)]">{money(p.price)}</p></div><ArrowUpRight size={12} className="shrink-0 text-[var(--jp-muted)]"/></a>)}</div>:<p className="rounded-lg border border-[var(--jp-line)] p-3 text-xs text-[var(--jp-muted)]">Discover our collection when products become available.</p>}</section>
  <div className="grid gap-5 lg:grid-cols-2">
  <section className="min-w-0"><h2 className="mb-3 text-base font-medium text-[var(--jp-primary)]">Recently viewed</h2>{recent.length?<div className="space-y-2">{recent.map(p=><a key={p.id} href={'/products/'+encodeURIComponent(p.id)} className="flex items-center gap-3 rounded-lg border border-[var(--jp-line)] p-2 hover:bg-[var(--jp-metric-a)]"><div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-[var(--jp-metric-b)]">{p.imageUrl&&<OptimizedProductImage src={p.imageUrl} widthHint={120} alt="" className="h-full w-full object-cover"/>}</div><div className="min-w-0 flex-1"><p className="truncate text-xs text-[var(--jp-primary)]">{p.title}</p><p className="mt-1 text-[11px] text-[var(--jp-muted)]">{money(p.price)}</p></div><ArrowUpRight size={14} className="shrink-0 text-[var(--jp-muted)]"/></a>)}</div>:<div className="rounded-lg border border-[var(--jp-line)] p-4 text-xs text-[var(--jp-muted)]"><Clock3 size={18} className="mb-2 text-[var(--jp-muted)]"/>Your browsing history will appear here.</div>}</section>
  <section className="min-w-0"><h2 className="mb-3 text-base font-medium text-[var(--jp-primary)]">Your reviews</h2>{orders===null||reviewCandidates.length&&!reviewData?<p className="text-xs text-[var(--jp-muted)]">Checking your reviews…</p>:rows.length?<div className="space-y-2">{rows.map(r=><div key={r.id} className="rounded-lg bg-[var(--jp-metric-b)] p-3"><div className="flex items-center gap-2"><Star size={15} className="shrink-0 text-[var(--jp-accent)]"/><p className="truncate text-xs font-medium text-[var(--jp-primary)]">{r.title}</p></div><p className="mt-1 text-[11px] text-[var(--jp-muted)]">{r.reviewed?'Review submitted':'Ready for your review'}</p><button type="button" className="mt-2 text-[11px] font-medium text-[var(--jp-primary)] underline underline-offset-2" onClick={()=>onReview(r.id)}>{r.reviewed?'View reviews':'Write a review'}</button></div>)}</div>:<div className="rounded-lg bg-[var(--jp-metric-b)] p-4 text-xs text-[var(--jp-muted)]"><Star size={18} className="mb-2 text-[var(--jp-accent)]"/>{reviewData?.failed?'Review details are temporarily unavailable.':'Your delivered purchases can be reviewed here.'}</div>}</section>
  </div>
 </div>;
}
