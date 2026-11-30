export interface RewardTier {id:string;orders:number;minimum:number;productId:string;title:string;imageUrl:string;size?:import('./productSizes').ProductSizeKey;kind?:'gift'|'vip';active?:boolean;worth?:number;bannerUrl?:string;description?:string;tag?:string;discountType?:'PERCENT'|'AMOUNT';discountValue?:number;usageLimit?:number;applicableProductIds?:string[];expiresAt?:string}
export interface RewardVersion {id:string;publishedAt:string;tiers:RewardTier[];schema?:2;eligibility?:RewardEligibility}
export interface RewardProgress extends RewardTier {completed:number;unlocked:boolean;redeemed:boolean;versionId?:string;voucherCode?:string;remainingUses?:number;available?:boolean}
export function qualifyingOrders(orders:any[],minimum:number,cutoff?:string){
 const seen=new Set<string>();
 return orders.filter(o=>{
  const id=String(o.id||o.orderNumber||'');if(!id||seen.has(id)||o.orderType==='Custom'||o.status!=='Delivered'||o.payment?.paymentStatus!=='Verified'||o.returnRequest&&['Approved','Refunded'].includes(o.returnRequest.status))return false;
  const amount=Number(o.subtotal)-Number(o.discountAmount||0);
  if(!Number.isFinite(amount)||amount<minimum)return false;
  if(cutoff){const at=[o.deliveredAt||o.updatedAt,o.payment?.paidAt].filter(Boolean).map(String).sort().at(-1);if(!at||at>cutoff)return false;}
  seen.add(id);return true;
 });
}
export function rewardProgram(versions:RewardVersion[],orders:any[],lockedId?:string){
 const locked=versions.find(v=>v.id===lockedId);if(locked)return locked;
 for(let i=0;i<versions.length-1;i++){const v=versions[i],first=v.tiers[0];if(first&&qualifyingOrders(orders,first.minimum,versions[i+1].publishedAt).length>=first.orders)return v;}
 return versions.at(-1);
}
export function rewardProgress(version:RewardVersion|undefined,orders:any[],earned:string[]=[]):RewardProgress[]{
 return (version?.tiers||[]).map(t=>{const completed=qualifyingOrders(orders,t.minimum).length;const redeemed=orders.some(o=>o.status!=='Cancelled'&&o.rewardGift?.versionId===version?.id&&o.rewardGift?.tierId===t.id);return {...t,completed,unlocked:earned.includes(t.id)||completed>=t.orders,redeemed};});
}

export interface RewardEligibility { mode:'all'|'exclude'|'selected'|'none'; customerIds:string[] }
export interface RewardDraft extends Omit<RewardTier,'imageUrl'|'size'|'id'> { id?:string;imageUrl?:string;size?:string }
export function rewardEligible(rule:RewardEligibility|undefined,customerId:string){
 const mode=rule?.mode||'all', selected=Boolean(customerId&&rule?.customerIds.includes(customerId));
 return mode==='all'||(mode==='exclude'&&!selected)||(mode==='selected'&&selected);
}
export function deliveredRewardOrders(orders:any[]){
 const seen=new Set<string>();
 return orders.filter(o=>{
  const id=String(o.id||o.orderNumber||'');
  const value=Number(o.subtotal)-Number(o.discountAmount||0);
  if(!id||seen.has(id)||o.status!=='Delivered'||o.payment?.paymentStatus==='Refunded'||['Approved','Refunded','Returned','Completed'].includes(o.returnRequest?.status)||!Number.isFinite(value)||value<=0)return false;
  seen.add(id);return true;
 });
}
// Missing delivery timestamps are treated conservatively as pre-publication.
// This avoids granting rewards to past customers solely because a date is absent.
function deliveredBy(orders:any[],cutoff:string){
 return orders.filter(o=>{const at=o.deliveredAt||o.courierShipment?.deliveredAt||o.updatedAt||o.createdAt;return !at||String(at)<=cutoff;}).length;
}
export function dynamicRewardProgress(versions:RewardVersion[],orders:any[],customerId:string,lockedId?:string,earned:string[]=[]):RewardProgress[]{
 const first=versions.findIndex(v=>v.schema===2);
 if(first<0){const v=rewardProgram(versions,orders,lockedId);return rewardProgress(v,orders,lockedId===v?.id?earned:[]).map(t=>({...t,versionId:v?.id}));}
 const delivered=deliveredRewardOrders(orders), completed=delivered.length;
 const result=new Map<string,RewardProgress>();
 // Preserve earned legacy gifts, but do not give legacy customers new retroactive gifts.
 const oldVersions=versions.slice(0,first),legacy=rewardProgram(oldVersions,orders,lockedId);
 if(legacy){
  const before=versions[first].publishedAt;
  for(const t of legacy.tiers){
   const current=qualifyingOrders(orders,t.minimum).length;
   const redeemed=orders.some(o=>o.status!=='Cancelled'&&o.rewardGift?.versionId===legacy.id&&o.rewardGift?.tierId===t.id);
   const reached=qualifyingOrders(orders,t.minimum,before).length>=t.orders||(lockedId===legacy.id&&earned.includes(t.id));
   if(redeemed||reached&&current>=t.orders)result.set(t.id,{...t,completed:current,unlocked:true,redeemed,versionId:legacy.id});
  }
 }
 const modern=versions.slice(first);
 for(let i=0;i<modern.length;i++){
  const v=modern[i],end=modern[i+1]?.publishedAt;
  if(!rewardEligible(v.eligibility,customerId))continue;
  const baseline=deliveredBy(delivered,v.publishedAt),endCount=end?deliveredBy(delivered,end):completed;
  for(const t of v.tiers){
   if(t.active===false||result.has(t.id))continue;
   const redemption=orders.some(o=>o.status!=='Cancelled'&&o.rewardGift?.tierId===t.id);
   if(redemption||baseline<t.orders&&endCount>=t.orders&&completed>=t.orders){
    result.set(t.id,{...t,completed,unlocked:true,redeemed:redemption,versionId:v.id});
   }
  }
 }
 const latest=modern[modern.length-1];
 if(rewardEligible(latest.eligibility,customerId)){
  const baseline=deliveredBy(delivered,latest.publishedAt);
  for(const t of latest.tiers){
   if(t.active===false||result.has(t.id)||baseline>=t.orders||completed>=t.orders)continue;
   result.set(t.id,{...t,completed,unlocked:false,redeemed:false,versionId:latest.id});
  }
 }
 return [...result.values()].sort((a,b)=>a.orders-b.orders);
}

/** Historical milestone snapshots are retained for already earned gifts, but only
 * the current programme can offer new milestones. Stable tier IDs prevent repeat claims. */
export function managedRewardProgress(versions:RewardVersion[],orders:any[],lockedId?:string,earned:string[]=[]):RewardProgress[]{
 const first=versions.findIndex(v=>v.schema===2);
 if(first<0){const v=rewardProgram(versions,orders,lockedId);return rewardProgress(v,orders,lockedId===v?.id?earned:[]).map(t=>({...t,versionId:v?.id}));}
 const results=new Map<string,RewardProgress>();
 const claimed=(id:string)=>orders.some(o=>o.status!=='Cancelled'&&o.rewardGift?.tierId===id);
 const legacy=rewardProgram(versions.slice(0,first),orders,lockedId);
 if(legacy)for(const t of legacy.tiers){
  const completed=qualifyingOrders(orders,t.minimum).length;
  if(claimed(t.id)||(lockedId===legacy.id&&earned.includes(t.id))||qualifyingOrders(orders,t.minimum,versions[first].publishedAt).length>=t.orders)results.set(t.id,{...t,completed,unlocked:true,redeemed:claimed(t.id),versionId:legacy.id});
 }
 for(let i=first;i<versions.length;i++){
  const v=versions[i],end=versions[i+1]?.publishedAt;
  for(const t of v.tiers){
   if(t.active===false||results.has(t.id))continue;
   const completed=qualifyingOrders(orders,t.minimum).length;
   const baseline=qualifyingOrders(orders,t.minimum,v.publishedAt).length;
   const reached=end?qualifyingOrders(orders,t.minimum,end).length:completed;
   if(claimed(t.id)||(baseline<t.orders&&reached>=t.orders&&completed>=t.orders))results.set(t.id,{...t,completed,unlocked:true,redeemed:claimed(t.id),versionId:v.id});
   else if(!end&&baseline<t.orders)results.set(t.id,{...t,completed,unlocked:false,redeemed:false,versionId:v.id});
  }
 }
 return [...results.values()].sort((a,b)=>a.orders-b.orders);
}
