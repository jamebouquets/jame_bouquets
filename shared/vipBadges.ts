import {deliveredRewardOrders} from './rewards';
export const VIP_RANKS=['None','Bronze','Silver','Gold','Platinum','Diamond','Ruby','Crown'] as const;
export type VipRank=typeof VIP_RANKS[number];
export interface VipBadgeRule {rank:VipRank;orders:number;iconUrl:string;active:boolean}
export interface VipBadgeVersion {publishedAt:string;rules:VipBadgeRule[]}
export type VipBadge = Pick<VipBadgeRule,'rank'|'iconUrl'>;
export const DEFAULT_VIP_BADGES:VipBadgeRule[]=VIP_RANKS.map((rank,i)=>({rank,orders:i===0?0:i*10,iconUrl:'',active:i===0}));
export function resolveVipBadge(versions:VipBadgeVersion[],orders:any[]):VipBadge{
 const delivered=deliveredRewardOrders(orders);
 const countBy=(cutoff:string)=>delivered.filter(o=>{const at=o.deliveredAt||o.courierShipment?.deliveredAt||o.updatedAt||o.createdAt;return !at||String(at)<=cutoff;}).length;
 let earned:VipBadge={rank:'None',iconUrl:versions.at(-1)?.rules.find(r=>r.rank==='None')?.iconUrl||''};
 for(let i=0;i<versions.length;i++){
  const version=versions[i],baseline=countBy(version.publishedAt),end=versions[i+1]?countBy(versions[i+1].publishedAt):delivered.length;
  for(const rule of version.rules){
   if(rule.active&&rule.rank!=='None'&&baseline<rule.orders&&end>=rule.orders&&delivered.length>=rule.orders&&VIP_RANKS.indexOf(rule.rank)>VIP_RANKS.indexOf(earned.rank))earned={rank:rule.rank,iconUrl:rule.iconUrl};
  }
 }
 // Icon updates are cosmetic and may apply to earned badges without changing eligibility.
 const current=versions.at(-1)?.rules.find(r=>r.rank===earned.rank);
 return current?{rank:earned.rank,iconUrl:current.iconUrl}:earned;
}
