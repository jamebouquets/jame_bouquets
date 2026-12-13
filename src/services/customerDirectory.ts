import type {Order,UserAccount} from '../types';
import {accountBanned} from '../../shared/accountOrderRules';
import {marketingSubscribed} from '../../shared/marketingConsent';
import {resolveVipMembership,type VipBadgeVersion} from '../../shared/vipBadges';
import {indiaDay,isPriced,totals,inQueue} from './orderOverview';

export const categories={
 all:'Total customers',vip:'VIP customers',inactive:'Inactive customers',never:'Never ordered',
 recent:'New customers',repeat:'Repeat buyers',active:'Active buyers',open:'Open orders',
 quotes:'Awaiting quotes',offers:'Email opt-ins',restricted:'Restricted accounts',guests:'Guest & unlinked orders'
};
export type Category=keyof typeof categories;
const emailKey=(value?:string)=>String(value||'').trim().toLowerCase();
const daysBetween=(today:string,day:string)=>day?Math.floor((Date.parse(today)-Date.parse(day))/86400000):null;

export function customerDirectory(customers:UserAccount[],orders:Order[],versions:VipBadgeVersion[],now:number){
 const today=indiaDay(now);
 type Group={key:string;user?:UserAccount;orders:Order[]};
 const groups:Group[]=[];
 const byId=new Map<string,Group|null>(),legacy=new Map<string,Group|null>();
 function index(map:Map<string,Group|null>,key:string,group:Group){
  if(key)map.set(key,map.has(key)?null:group);
 }
 for(const [i,user] of customers.entries()){
  const group:Group={key:'account-'+(user.id||user.customerId||i),user,orders:[]};
  groups.push(group);
  if(user.customerId)index(byId,user.customerId,group);
  else index(legacy,emailKey(user.email),group);
 }
 const seen=new Set<string>();
 for(const order of orders){
  if(seen.has(order.id))continue;
  seen.add(order.id);
  // A delivery phone or recipient email can belong to someone else.
  let match=order.customerId?byId.get(order.customerId):undefined;
  if(!order.customerId&&order.authenticatedCustomer===true){
   const candidate=legacy.get(emailKey(order.customerEmail));
   if(candidate?.user&&Date.parse(order.createdAt)>=Date.parse(candidate.user.createdAt))match=candidate;
  }
  if(match)match.orders.push(order);
  else groups.push({key:'order-'+order.id,orders:[order]});
 }
 return groups.map(({key,user,orders})=>{
  orders.sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
  const last=orders[0],placed=orders.filter(isPriced);
  const latest=placed[0],joined=indiaDay(user?.createdAt||''),lastDay=indiaDay(latest?.createdAt||'');
  const since=daysBetween(today,lastDay),age=daysBetween(today,joined);
  const name=user?.name||last?.customer.fullName||'Customer';
  const email=user?user.email:last?.customer.email||last?.customerEmail||'';
  const phone=user?user.phone||'':last?.customer.phone||'';
  const membership=user?resolveVipMembership(versions,orders):undefined;
  const stats=totals(placed);
  const open=orders.filter(o=>o.status!=='Delivered'&&o.status!=='Cancelled').length;
  const quotes=orders.filter(o=>inQueue(o,'quotes')).length;
  const delivered=placed.filter(o=>o.status==='Delivered'&&o.payment.paymentStatus!=='Refunded');
  const deliveredValue=totals(delivered).value;
  const restricted=!!user&&(accountBanned(user.bannedUntil,now)||!!user.accountDeletion||!!user.rewardRestriction);
  const opted=!!user&&!!email&&marketingSubscribed(user.marketingPreference)&&!user.marketingPreference?.resubscribeRequestedAt&&!user.accountDeletion&&!accountBanned(user.bannedUntil,now);
  const tags:Category[]=user?['all']:['guests'];
  if(user){
   if(membership?.earned)tags.push('vip');
   if(since!==null&&since>=60&&!open)tags.push('inactive');
   if(!placed.length)tags.push('never');
   if(age!==null&&age>=0&&age<30)tags.push('recent');
   if(delivered.length>=2)tags.push('repeat');
   if(since!==null&&since<60)tags.push('active');
   if(open)tags.push('open');
   if(quotes)tags.push('quotes');
   if(opted)tags.push('offers');
   if(restricted)tags.push('restricted');
  }
  const text=[name,email,phone,user?.customerId,user?.alternativePhone,user?.address,membership?.badge.rank,
   ...orders.flatMap(o=>[o.orderNumber,o.customer.city,o.customer.pincode])].join(' ').toLowerCase();
  return {key,user,name,email,phone,orders,joined,lastDay,since,stats,open,quotes,deliveredValue,membership,restricted,opted,tags,text};
 });
}
export type CustomerRecord=ReturnType<typeof customerDirectory>[number];
export const sorts={name:'Name A–Z',joined:'Newest registration',recent:'Latest order',oldest:'Oldest order activity',value:'Highest delivered value',count:'Most orders'};
export type Filters={query:string;from:string;to:string;date:'joined'|'lastDay';opted:boolean;sort:keyof typeof sorts};
export function findCustomers(rows:CustomerRecord[],category:Category,badge:string|undefined,f:Filters){
 const terms=f.query.toLowerCase().trim().split(/\s+/);
 return rows.filter(r=>{
  if(badge!==undefined?r.membership?.ruleId!==badge:!r.tags.includes(category))return false;
  const day=r[f.date];
  return (!f.opted||r.opted)&&(!f.from||day>=f.from)&&(!f.to||!!day&&day<=f.to)&&terms.every(t=>r.text.includes(t));
 }).sort((a,b)=>{
  const cmp=f.sort==='joined'?b.joined.localeCompare(a.joined):
   f.sort==='recent'?b.lastDay.localeCompare(a.lastDay):
   f.sort==='oldest'?(a.lastDay||'9999').localeCompare(b.lastDay||'9999'):
   f.sort==='value'?b.deliveredValue-a.deliveredValue:
   f.sort==='count'?b.stats.count-a.stats.count:0;
  return cmp||a.name.localeCompare(b.name)||a.key.localeCompare(b.key);
 });
}
