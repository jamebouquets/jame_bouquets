import test from 'node:test';import assert from 'node:assert/strict';import {qualifyingOrders,rewardProgram,rewardProgress} from '../shared/rewards';const tier={id:'t',orders:3,minimum:149,productId:'p',title:'Gift',imageUrl:''};const old={id:'old',publishedAt:'2026-01-01',tiers:[tier]},next={id:'new',publishedAt:'2026-12-01',tiers:[{...tier,orders:5}]};const orders=[1,2,3].map(i=>({id:String(i),status:'Delivered',subtotal:149,discountAmount:0,deliveredAt:'2026-11-01',payment:{paymentStatus:'Verified',paidAt:'2026-11-01'}}));test('grandfathers customers reaching first milestone before version change',()=>{assert.equal(rewardProgram([old,next],orders)?.id,'old');assert.equal(rewardProgram([old,next],orders.slice(0,2))?.id,'new');assert.equal(rewardProgress(old,orders)[0].unlocked,true);});test('discount and payment eligibility',()=>{assert.equal(qualifyingOrders([{...orders[0],discountAmount:1},{...orders[1],status:'Cancelled'},{...orders[2],payment:{paymentStatus:'Pending on Delivery'}}],149).length,0);});
import {managedRewardProgress} from '../shared/rewards';
const modern={id:'modern',schema:2 as const,publishedAt:'2026-10-01',tiers:[{...tier,id:'stable',active:true}]};
const empty={id:'empty',schema:2 as const,publishedAt:'2026-12-01',tiers:[]};
test('empty programme preserves previously earned gift and original version',()=>{const rows=managedRewardProgress([modern,empty],orders);assert.equal(rows.length,1);assert.equal(rows[0].unlocked,true);assert.equal(rows[0].versionId,'modern');});
test('empty programme removes unfinished milestones',()=>{assert.deepEqual(managedRewardProgress([modern,empty],orders.slice(0,2)),[]);});
test('new milestones are not awarded retroactively',()=>{assert.deepEqual(managedRewardProgress([{...modern,publishedAt:'2026-12-01'}],orders),[]);});
test('stable reward identifiers prevent duplicate gifts across edits',()=>{const used=orders.map((o,i)=>i===0?{...o,rewardGift:{versionId:'modern',tierId:'stable'}}:o);const rows=managedRewardProgress([modern,{...modern,id:'changed',publishedAt:'2026-12-01'}],used);assert.equal(rows.length,1);assert.equal(rows[0].redeemed,true);});

import {milestoneTarget,type MilestoneMode} from '../shared/rewards';
function programme(mode:MilestoneMode,amount:number){
 return {...modern,tiers:[{...tier,mode,amount}]};
}
test('amount sums discounted qualifying purchases once and excludes fees',()=>{
 const v=programme('amount',300);
 const paid={...orders[0],subtotal:160,discountAmount:9,deliveryCharge:100};
 const items=[paid,paid,{...orders[2],subtotal:148},{...orders[1],orderType:'Custom'}];
 const [row]=managedRewardProgress([v],items);
 assert.equal(row.spent,151);
 assert.equal(row.unlocked,false);
 assert.equal(managedRewardProgress([v],[...items,orders[1]])[0].unlocked,true);
});
test('both requires spend and count independently',()=>{
 assert.equal(managedRewardProgress([programme('both',298)],orders.slice(0,2))[0].unlocked,false);
 assert.equal(managedRewardProgress([programme('both',448)],orders)[0].unlocked,false);
 assert.equal(managedRewardProgress([programme('both',447)],orders)[0].unlocked,true);
});
test('amount respects publication boundaries and earned snapshots',()=>{
 const v=programme('amount',298);
 assert.deepEqual(managedRewardProgress([{...v,publishedAt:empty.publishedAt}],orders),[]);
 assert.equal(managedRewardProgress([v,empty],orders)[0].unlocked,true);
 assert.deepEqual(managedRewardProgress([v,empty],orders.slice(0,1)),[]);
});
test('validate required thresholds, ignore inactive inputs and support old tiers',()=>{
 assert.deepEqual(milestoneTarget(tier),{mode:'orders',orders:3,amount:0});
 assert.deepEqual(milestoneTarget({mode:'amount',amount:149.99}),{mode:'amount',orders:1,amount:149.99});
 for(const amount of [0,-1,Infinity,NaN,0.001,undefined])assert.equal(milestoneTarget({...tier,mode:'both',amount}),null);
 assert.equal(milestoneTarget({mode:'both',orders:0,amount:10}),null);
});
