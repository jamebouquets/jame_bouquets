import CustomerCopy from './CustomerCopy';
import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,ShoppingBag,PackageCheck,Heart,Gift,Star} from 'lucide-react';
import type {Order,RibbonBouquet} from '../types';
import {apiGetProductReviews} from '../services/api';
import ProfileProductCarousel,{type ProfileCartAction} from './ProfileProductCarousel';

export type OverviewTab='My orders'|'Wishlist'|'My rewards';
type Props={name:string;orders:Order[]|null;products:RibbonBouquet[];wishlist:string[];recentlyViewed:string[];rewardCount:number|null;userId:string;onNavigate:(tab:OverviewTab)=>void;onReview:(id:string)=>void;onAdd:ProfileCartAction;onToggle:(id:string)=>void};
const validDelivery=(o:Order)=>o.status==='Delivered'&&o.payment?.paymentStatus!=='Refunded'&&!['Approved','Refunded','Returned','Completed'].includes(o.returnRequest?.status||'');
export default function ProfileOverview({name,orders,products,wishlist,recentlyViewed,rewardCount,userId,onNavigate,onReview,onAdd,onToggle}:Props){
 const delivered=orders?.filter(validDelivery);
 const metrics=[
  {label:'Total orders',value:orders?.length,Icon:ShoppingBag,tab:'My orders' as const,tint:'rose'},
  {label:'Delivered',value:delivered?.length,Icon:PackageCheck,tab:'My orders' as const,tint:'sand'},
  {label:'Wishlist',value:wishlist.length,Icon:Heart,tab:'Wishlist' as const,tint:'rose'},
  {label:'Total rewards',value:rewardCount,Icon:Gift,tab:'My rewards' as const,tint:'sand'}
 ];
 const recent=useMemo(()=>recentlyViewed.map(id=>products.find(p=>p.id===id)).filter((p):p is RibbonBouquet=>Boolean(p)),[products,recentlyViewed]);
 const recommended=useMemo(()=>{
  const preferred=new Set([...recent.map(p=>p.category),...products.filter(p=>wishlist.includes(p.id)).map(p=>p.category)]);
  const excluded=new Set(recent.map(p=>p.id));
  return products.filter(p=>p.inStock&&p.stockLeft!==0&&!excluded.has(p.id)).sort((a,b)=>Number(preferred.has(b.category))-Number(preferred.has(a.category))||Number(Boolean(b.featured))-Number(Boolean(a.featured)));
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
  <div><p className="text-[10px] uppercase tracking-[.22em] text-[var(--jp-muted)]"><CustomerCopy id="profile.account" fallback="Your account"/></p><h1 className="mt-1 text-2xl sm:text-3xl font-light tracking-tight text-[var(--jp-primary)]">Welcome, {name.trim().split(/\s+/)[0]||'Member'}.</h1><p className="mt-1 text-xs text-[var(--jp-muted)]"><CustomerCopy id="profile.journey" fallback="A little glimpse of your Jame Bouquets journey."/></p></div>
  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{metrics.map(({label,value,Icon,tab,tint},i)=><button key={label} type="button" onClick={()=>onNavigate(tab)} className={'jb-profile-metric relative min-h-[126px] overflow-hidden rounded-xl p-3.5 text-left text-[var(--jp-primary)] transition-transform hover:-translate-y-0.5 '+(tint==='rose'?'bg-[var(--jp-metric-a)]':'bg-[var(--jp-metric-b)]')}>
    <span aria-hidden="true" className="absolute -right-5 -top-5 h-24 w-24 rounded-full border border-current opacity-[.10]"/><span aria-hidden="true" className="absolute right-1 top-1 h-16 w-16 rounded-full border border-current opacity-[.10]"/>
    <Icon aria-hidden="true" className={'absolute right-3 top-3 h-8 w-8 '+(i%2?'text-[var(--jp-accent)]':'text-[var(--jp-primary)]')} strokeWidth={1.2}/><span className="relative block text-[10px] font-medium leading-4 max-w-[76%]">{label}</span><span className="relative mt-5 block text-3xl font-light tabular-nums">{value??'—'}</span><ArrowUpRight aria-hidden="true" className="absolute right-3 bottom-3 h-3.5 w-3.5 opacity-65"/>
  </button>)}</div>
  <ProfileProductCarousel title="Recommended for you" products={recommended} wishlist={wishlist} onToggle={onToggle} onAdd={onAdd}/>
  <ProfileProductCarousel title="Recently viewed" products={recent} wishlist={wishlist} onToggle={onToggle} onAdd={onAdd}/>
  <div className="grid gap-3">
  <section className="min-w-0"><h2 className="mb-3 text-base font-medium text-[var(--jp-primary)]"><CustomerCopy id="profile.reviews" fallback="Your reviews"/></h2>{orders===null||reviewCandidates.length&&!reviewData?<p className="text-xs text-[var(--jp-muted)]">Checking your reviews…</p>:rows.length?<div className="space-y-2">{rows.map(r=><div key={r.id} className="rounded-lg bg-[var(--jp-metric-b)] p-3"><div className="flex items-center gap-2"><Star size={15} className="shrink-0 text-[var(--jp-accent)]"/><p className="truncate text-xs font-medium text-[var(--jp-primary)]">{r.title}</p></div><p className="mt-1 text-[11px] text-[var(--jp-muted)]">{r.reviewed?'Review submitted':'Ready for your review'}</p><button type="button" className="mt-2 text-[11px] font-medium text-[var(--jp-primary)] underline underline-offset-2" onClick={()=>onReview(r.id)}>{r.reviewed?'View reviews':'Write a review'}</button></div>)}</div>:<div className="rounded-lg bg-[var(--jp-metric-b)] p-4 text-xs text-[var(--jp-muted)]"><Star size={18} className="mb-2 text-[var(--jp-accent)]"/>{reviewData?.failed?'Review details are temporarily unavailable.':'Your delivered purchases can be reviewed here.'}</div>}</section>
  </div>
 </div>;
}
