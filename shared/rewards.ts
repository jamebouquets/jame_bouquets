export interface RewardTier {id:string;orders:number;minimum:number;productId:string;title:string;imageUrl:string;size?:import('./productSizes').ProductSizeKey}
export interface RewardVersion {id:string;publishedAt:string;tiers:RewardTier[]}
export interface RewardProgress extends RewardTier {completed:number;unlocked:boolean;redeemed:boolean}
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
