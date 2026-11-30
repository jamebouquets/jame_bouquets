
import type {Db,ClientSession} from 'mongodb';
import {createHash} from 'node:crypto';
import {dynamicRewardProgress,rewardProgram,type RewardVersion} from '../shared/rewards';
export async function customerRewards(db:Db,account:any,session?:ClientSession){
 const opts=session?{session}:{};
 const config=await db.collection('reward_program').findOne({key:'active'},opts);
 const versions=(Array.isArray(config?.versions)?config.versions:[]) as RewardVersion[];
 const orders=await db.collection('orders').find(account.customerId?{customerId:account.customerId}:{customerEmail:account.email,authenticatedCustomer:true,customerId:{$exists:false}},opts).toArray();
 const version=rewardProgram(versions,orders,account.rewardVersionId);
 const earned=Array.isArray(account.earnedRewards)?account.earnedRewards:[];
 const v2=versions.some(v=>v.schema===2);
 const tiers=dynamicRewardProgress(versions,orders,account.customerId||'',account.rewardVersionId,earned);
 if(!v2&&version&&tiers[0]?.unlocked){
  await db.collection('customers').updateOne({id:account.id,$or:[{rewardVersionId:version.id},{rewardVersionId:{$exists:false}}]},{$set:{rewardVersionId:version.id},$addToSet:{earnedRewards:{$each:tiers.filter(t=>t.unlocked).map(t=>t.id)}}} as any,opts);
 }
 for(const t of tiers){
  if(t.kind==='vip'&&t.unlocked&&account.customerId&&account.isVerified){
   const code='VIP-'+createHash('sha256').update(account.customerId+'|'+t.id).digest('hex').slice(0,22).toUpperCase();
   const uses=orders.filter(o=>o.status!=='Cancelled'&&o.couponCode===code).length;
   const expiry=t.expiresAt||'9999-12-31';
   t.remainingUses=Math.max(0,(t.usageLimit||1)-uses);
   t.voucherCode=code;
   t.redeemed=t.remainingUses===0;
   // These are private, account-bound vouchers, not transferable marketing coupons.
   await db.collection('coupons').updateOne({code},{$setOnInsert:{id:'reward-'+code,code,discountType:t.discountType||'PERCENT',discountValue:t.discountValue||0,expiresAt:expiry,applicableProductIds:t.applicableProductIds||[],usageLimitPerCustomer:t.usageLimit||1,firstOrderOnly:false,active:true,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),rewardTierId:t.id,rewardCustomerId:account.customerId}},{...opts,upsert:true});
  }
  if(t.kind!=='vip'&&t.unlocked&&!t.redeemed){
   const product=await db.collection('products').findOne({id:t.productId,inStock:{$ne:false},stockLeft:{$gte:1}},opts);
   t.available=Boolean(product);
  }
 }
 return {versionId:v2?(versions.at(-1)?.id||''):(version?.id||''),tiers};
}
