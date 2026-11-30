import type {Db,ClientSession} from 'mongodb';
import {rewardProgram,rewardProgress,managedRewardProgress,type RewardVersion} from '../shared/rewards';
export async function customerRewards(db:Db,account:any,session?:ClientSession){
 if(account.accountDeletion||account.rewardRestriction)return {versionId:'',tiers:[],restriction:account.accountDeletion?'deletion_pending':String(account.rewardRestriction.reason||'restricted')};
 const opts=session?{session}:{};
 const access=await db.collection('reward_restriction_settings').findOne({key:'active'},opts);
 if(access?.enabled===false)return {versionId:'',tiers:[],restriction:'global_disabled'};
 const config=await db.collection('reward_program').findOne({key:'active'},opts);
 const versions=(Array.isArray(config?.versions)?config.versions:[]) as RewardVersion[];
 const orders=await db.collection('orders').find(account.customerId?{customerId:account.customerId}:{customerEmail:account.email,authenticatedCustomer:true,customerId:{$exists:false}},opts).toArray();
 if(versions.some(v=>v.schema===2))return {versionId:versions.at(-1)?.id||'',tiers:managedRewardProgress(versions,orders,account.rewardVersionId,Array.isArray(account.earnedRewards)?account.earnedRewards:[])};
 const version=rewardProgram(versions,orders,account.rewardVersionId);
 const tiers=rewardProgress(version,orders,account.rewardVersionId===version?.id&&Array.isArray(account.earnedRewards)?account.earnedRewards:[]);
 if(version&&tiers[0]?.unlocked){
  const earned=tiers.filter(t=>t.unlocked).map(t=>t.id);
  await db.collection('customers').updateOne({id:account.id,$or:[{rewardVersionId:version.id},{rewardVersionId:{$exists:false}}]},{$set:{rewardVersionId:version.id},$addToSet:{earnedRewards:{$each:earned}}} as any,opts);
 }
 return {versionId:version?.id||'',tiers:tiers.map(t=>({...t,versionId:version?.id}))};
}
