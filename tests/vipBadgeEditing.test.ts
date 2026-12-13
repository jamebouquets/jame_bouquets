import test from 'node:test';
import assert from 'node:assert/strict';
import {currentBadges,prepareBadges,resolveVipBadge} from '../shared/vipBadges';

const badge=(rank:string,orders:number)=>({rank,orders,active:true,iconUrl:''});
const legacy={publishedAt:'2026-01-01',rules:[badge('None',0),badge('Bronze',1),badge('Silver',2)]};
const orders=[1,2].map(id=>({id:String(id),status:'Delivered',subtotal:149,deliveredAt:'2026-01-02'}));
const rules=currentBadges(legacy);
const later=(rows:typeof rules)=>({publishedAt:'2026-01-03',rules:rows});
test('renaming an earned legacy badge keeps its identity and updates the icon',()=>{
 const iconUrl='https://res.cloudinary.com/shop/image/upload/badge.webp';
 const changed=prepareBadges([...rules.slice(0,2),{...rules[2],rank:'Rose',iconUrl}],legacy,()=>assert.fail());
 assert.deepEqual(resolveVipBadge([legacy,{publishedAt:'2026-01-03',rules:changed}],orders),{completed:2,rank:'Rose',iconUrl});
});
test('removal falls back to the next earned rank while pausing retains existing holders',()=>{
 assert.equal(resolveVipBadge([legacy,later(rules.slice(0,2))],orders).rank,'Bronze');
 assert.equal(resolveVipBadge([legacy,later(rules.map(r=>({...r,active:false})))],orders).rank,'Silver');
 assert.deepEqual(resolveVipBadge([legacy,later([])],orders),{completed:2,rank:'Member',iconUrl:''});
 assert.deepEqual(currentBadges(later([])),[]);
});
test('new badge with an old name does not inherit earlier grants',()=>{
 const removed=later(rules.slice(0,2));
 const changed=prepareBadges([...removed.rules,badge('Silver',2)],removed,()=>'fresh');
 const next={publishedAt:'2026-01-04',rules:changed};
 assert.equal(resolveVipBadge([legacy,removed,next],orders).rank,'Bronze');
});
test('a new tier is offered by order count and unlocked on a future delivery',()=>{
 const next=later([{id:'new',...badge('Jasmine',3)},...rules]);
 assert.equal(resolveVipBadge([legacy,next],orders).nextRank,'Jasmine');
 assert.equal(resolveVipBadge([legacy,next],[...orders,{...orders[0],id:'3',deliveredAt:'2026-01-04'}]).rank,'Jasmine');
 assert.equal(resolveVipBadge([later([{id:'starter',...badge('Seed',0)}])],[]).rank,'Seed');
});
test('reject duplicate names, ids and active thresholds, invalid names and unknown ids',()=>{
 for(const row of [badge('  BRONZE ',3),badge('A',1),badge('',3),badge('A',-1),{...badge('A',3),id:'Silver'},{...badge('A',3),id:'unknown'}])
  assert.throws(()=>prepareBadges([...rules,row],legacy,()=>'new'));
 assert.deepEqual(prepareBadges([],legacy,()=>'unused'),[]);
});

test('existing starter labels remain unchanged before the first edit',()=>{
 assert.equal(resolveVipBadge([],[]).rank,'Brass');
 assert.equal(resolveVipBadge([],orders).rank,'None');
});
