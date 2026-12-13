import test from 'node:test';
import assert from 'node:assert/strict';
import {customerDirectory,findCustomers,type Filters} from '../src/services/customerDirectory';
import type {Order,UserAccount} from '../src/types';
import {recordMarketingPreference} from '../shared/marketingConsent';
const now=Date.parse('2027-01-01T00:00:00+05:30');
const account=(id:string):UserAccount=>({id,customerId:'C-'+id,name:'Buyer '+id,email:id+'@test.invalid',phone:'9999999999',createdAt:'2026-01-01'});
const order=(id:string,props:Partial<Order>={})=>({id,orderNumber:'O-'+id,customerId:'C-a',authenticatedCustomer:true,createdAt:'2026-11-02',deliveredAt:'2026-11-03',status:'Delivered',totalAmount:200,subtotal:160,customer:{email:'b@test.invalid',phone:'9999999999',city:'Kolkata'},payment:{paymentStatus:'Verified'},...props} as Order);
const filters:Filters={query:'',sort:'joined',from:'',to:'',date:'joined',opted:false};
test('accounts sharing a phone stay separate from recipients, guests and retired IDs',()=>{
 const records=customerDirectory([account('a'),account('b')],[order('1'),order('1'),order('2',{customerId:undefined,authenticatedCustomer:false,customerEmail:'a@test.invalid'}),order('3',{customerId:'retired',customerEmail:'a@test.invalid'})],[],now);
 assert.equal(records.length,4);assert.equal(records[0].stats.count,1);
 assert.ok(records[1].tags.includes('never'));assert.equal(records.filter(r=>r.tags.includes('guests')).length,2);
 assert.equal(findCustomers(records,'all',undefined,{...filters,query:'O-1 kolkata'})[0].user?.id,'a');
});
test('legacy matching requires unique authenticated email and a later order',()=>{
 const user={...account('a'),customerId:undefined};
 const legacy=order('1',{customerId:undefined,customerEmail:' A@TEST.INVALID '});
 const [r]=customerDirectory([user],[legacy,{...legacy,id:'2',createdAt:'2025-12-31'}],[],now);
 assert.equal(r.stats.count,1);
 assert.equal(customerDirectory([user,{...user,id:'other'}],[legacy],[],now)[0].stats.count,0);
});
test('inactivity uses 60 IST calendar days and excludes unfinished orders and enquiries',()=>{
 const [r]=customerDirectory([account('a')],[order('1')],[],now);
 assert.equal(r.since,60);assert.ok(r.tags.includes('inactive'));
 assert.ok(!customerDirectory([account('a')],[order('1')],[],now-1)[0].tags.includes('inactive'));
 const enquiry=order('2',{orderType:'Custom',status:'Pending'});
 const [open]=customerDirectory([account('a')],[order('1'),enquiry],[],now);
 assert.equal(open.quotes,1);assert.ok(!open.tags.includes('inactive'));
 assert.ok(customerDirectory([account('a')],[enquiry],[],now)[0].tags.includes('never'));
});
test('current badge IDs survive renames, disappear on removal and exclude starter from earned VIPs',()=>{
 const rule={id:'rank',orders:1,rank:'Silver',iconUrl:'',active:true};
 const first={publishedAt:'2026-01-02',rules:[rule]};
 const second={publishedAt:'2026-12-10',rules:[{...rule,rank:'Lily'}]};
 const rows=customerDirectory([account('a'),account('b')],[order('1')],[first,second],now);
 assert.equal(rows[0].membership?.badge.rank,'Lily');
 assert.equal(findCustomers(rows,'vip','rank',filters).length,1);
 assert.equal(findCustomers(rows,'vip',undefined,filters).length,1);
 assert.ok(!customerDirectory([account('a')],[order('1')],[first,{...second,rules:[]}],now)[0].tags.includes('vip'));
 assert.ok(!customerDirectory([account('a')],[],[],now)[0].tags.includes('vip'));
});
test('offers filter excludes absent consent, bans and pending deletion',()=>{
 const opt=recordMarketingPreference(true,'signup')!;
 const rows=customerDirectory([account('a'),{...account('b'),marketingPreference:opt},{...account('c'),marketingPreference:opt,bannedUntil:'permanent'},{...account('d'),marketingPreference:opt,accountDeletion:{requestedAt:'2026-12-20',dueAt:'2027-01-19'}}],[],[],now);
 assert.deepEqual(findCustomers(rows,'all',undefined,{...filters,opted:true}).map(r=>r.user?.id),['b']);
});
test('dates, sorting, search and spend include finalized custom prices',()=>{
 const rows=customerDirectory([account('a'),account('b')],[order('1'),order('2',{customerId:'C-b',orderType:'Custom',customDetails:{finalPrice:600} as Order['customDetails']})],[],now);
 const result=findCustomers(rows,'all',undefined,{...filters,date:'lastDay',from:'2026-11-02',to:'2026-11-02',sort:'value'});
 assert.equal(result[0].deliveredValue,600);assert.equal(result[1].user?.id,'a');
 assert.equal(findCustomers(rows,'all',undefined,{...filters,query:'C-b'}).length,1);
});
