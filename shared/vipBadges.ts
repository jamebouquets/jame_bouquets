import {deliveredRewardOrders} from './rewards';
export const VIP_RANKS=['None','Bronze','Silver','Gold','Platinum','Diamond','Ruby','Crown'] as const;
export type VipRank=typeof VIP_RANKS[number];
export interface VipBadgeRule {rank:VipRank;orders:number;iconUrl:string;active:boolean}
export interface VipBadgeVersion {publishedAt:string;rules:VipBadgeRule[]}
export type VipBadge = {rank:VipRank|'Brass';iconUrl:string;completed?:number;nextRank?:VipRank;nextOrders?:number};
export const DEFAULT_VIP_BADGES:VipBadgeRule[]=VIP_RANKS.map((rank,i)=>({rank,orders:i===0?0:i*10,iconUrl:'',active:i===0}));
export function resolveVipBadge(versions:VipBadgeVersion[],orders:any[]):VipBadge{
 const delivered=deliveredRewardOrders(orders);
 const countBy=(cutoff:string)=>delivered.filter(o=>{const at=o.deliveredAt||o.courierShipment?.deliveredAt||o.updatedAt||o.createdAt;return !at||String(at)<=cutoff;}).length;
 let earned:VipBadgeRule={orders:0,active:true,rank:'None',iconUrl:versions.at(-1)?.rules.find(r=>r.rank==='None')?.iconUrl||''};
 for(let i=0;i<versions.length;i++){
  const version=versions[i],baseline=countBy(version.publishedAt),end=versions[i+1]?countBy(versions[i+1].publishedAt):delivered.length;
  for(const rule of version.rules){
   if(rule.active&&rule.rank!=='None'&&baseline<rule.orders&&end>=rule.orders&&delivered.length>=rule.orders&&VIP_RANKS.indexOf(rule.rank)>VIP_RANKS.indexOf(earned.rank))earned=rule;
  }
 }
 // Icon updates are cosmetic and may apply to earned badges without changing eligibility.
 const current=versions.at(-1)?.rules.find(r=>r.rank===earned.rank);
 const latest=versions.at(-1);const baseline=latest?countBy(latest.publishedAt):delivered.length;
 const next=latest?.rules.filter(r=>r.active&&VIP_RANKS.indexOf(r.rank)>VIP_RANKS.indexOf(earned.rank)&&r.orders>Math.max(baseline,delivered.length)).sort((a,b)=>a.orders-b.orders)[0];
 return {rank:delivered.length===0?'Brass':earned.rank,iconUrl:current?.iconUrl??earned.iconUrl,completed:delivered.length,...(next?{nextRank:next.rank,nextOrders:next.orders}:{})};
}
