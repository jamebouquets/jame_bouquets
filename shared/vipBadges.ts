import {deliveredRewardOrders} from './rewards';

// Original names double as permanent IDs for snapshots saved before custom badges.
export const VIP_RANKS=['None','Bronze','Silver','Gold','Platinum','Diamond','Ruby','Crown'] as const;
export type VipRank=string;
export interface VipBadgeRule {id?:string;rank:string;orders:number;iconUrl:string;active:boolean}
export interface VipBadgeVersion {publishedAt:string;rules:VipBadgeRule[]}
export type VipBadge = {rank:string;iconUrl:string;completed?:number;nextRank?:string;nextOrders?:number};
export const DEFAULT_VIP_BADGES:VipBadgeRule[]=VIP_RANKS.map((id,i)=>({
 id,rank:i===0?'Brass':id,orders:i*10,iconUrl:'',active:i===0
}));

export function currentBadges(version?:VipBadgeVersion){
 return (version?.rules??DEFAULT_VIP_BADGES).map(rule=>({
  ...rule,id:rule.id??rule.rank,rank:!rule.id&&rule.rank==='None'?'Brass':rule.rank
 }));
}

export function prepareBadges(input:unknown,previous:VipBadgeVersion|undefined,newId:()=>string){
 if(!Array.isArray(input))throw Error('Expected a list of badges.');
 const existing=new Set(currentBadges(previous).map(r=>r.id));
 const ids=new Set<string>(),names=new Set<string>(),counts=new Set<number>();
 const rules:VipBadgeRule[]=input.map(row=>{
  const rank=typeof row?.rank==='string'?row.rank.trim().replace(/ +/g,' '):'';
  if(!rank||rank.length>40||/[<>\x00-\x1f]/.test(rank))throw Error('Enter a badge name of 1–40 characters.');
  const name=rank.normalize('NFKC').toLowerCase();
  if(names.has(name))throw Error('Each badge needs a different name.');
  names.add(name);
  if(row.id!==undefined&&!existing.has(row.id))throw Error('Badges changed. Reload before publishing.');
  const id=row.id??newId();
  if(ids.has(id))throw Error('Duplicate badge ID.');
  ids.add(id);
  const {active,orders,iconUrl}=row;
  if(typeof active!=='boolean'||!Number.isInteger(orders)||orders<0||orders>10000)
   throw Error('Use whole order counts between 0 and 10,000.');
  if(active&&counts.has(orders))throw Error('Active badges need different order counts.');
  if(active)counts.add(orders);
  if(typeof iconUrl!=='string'||iconUrl.length>2048||(iconUrl&&!/^https:\/\/res\.cloudinary\.com\//.test(iconUrl)))
   throw Error('Choose an uploaded badge icon.');
  return {id,rank,orders,active,iconUrl};
 });
 return rules.sort((a,b)=>a.orders-b.orders);
}

export function resolveVipBadge(versions:VipBadgeVersion[],orders:any[]):VipBadge{
 return resolveVipMembership(versions,orders).badge;
}
export function resolveVipMembership(versions:VipBadgeVersion[],orders:any[]){

 const delivered=deliveredRewardOrders(orders),completed=delivered.length;
 const latest=versions.at(-1);
 const rules=currentBadges(latest).sort((a,b)=>a.orders-b.orders);
 const countBy=(cutoff:string)=>delivered.filter(o=>{
  const at=o.deliveredAt||o.courierShipment?.deliveredAt||o.updatedAt||o.createdAt;
  return !at||String(at)<=cutoff;
 }).length;
 const earned=new Set<string>();
 let end=completed;
 for(let i=versions.length-1;i>=0;i--){
  const version=versions[i],baseline=countBy(version.publishedAt);
  for(const rule of version.rules){
   if(rule.active&&baseline<rule.orders&&end>=rule.orders&&completed>=rule.orders)
    earned.add(rule.id??rule.rank);
  }
  end=baseline;
 }
 // Removed IDs disappear. A paused badge remains visible to existing holders.
 const current=rules.filter(r=>r.orders===0?r.active:earned.has(r.id)).at(-1);
 const next=rules.find(r=>r.active&&r.orders>Math.max(completed,current?.orders??0));
 // Keep the legacy unranked label until the owner publishes the editable starter.
 const legacyUnranked=completed>0&&current?.id==='None'&&!latest?.rules.some(r=>r.id==='None');
 const badge:VipBadge={rank:legacyUnranked?'None':current?.rank??'Member',iconUrl:current?.iconUrl??'',completed,
  ...(next?{nextRank:next.rank,nextOrders:next.orders}:{})};
 return {badge,ruleId:legacyUnranked?undefined:current?.id,earned:!!current&&current.orders>0};
}
