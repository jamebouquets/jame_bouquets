
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultChat,validateChat,publicChat,resolvePath} from '../shared/chatbot';
test('default config and nested delivery path',()=>{const c=validateChat(defaultChat);assert.equal(resolvePath(c.topics,['issues','delivery','delay']).at(-1)?.label,'Delivery delay');});
test('disabled topics are hidden and cannot resolve',()=>{const c=structuredClone(defaultChat);c.topics[1].enabled=false;assert.equal(publicChat(c).topics.some(t=>t.id==='issues'),false);assert.throws(()=>resolvePath(c.topics,['issues']));});
test('reject duplicate IDs and invalid settings',()=>{const c=structuredClone(defaultChat);c.topics.push(c.topics[0]);assert.throws(()=>validateChat(c));assert.throws(()=>validateChat({...defaultChat,typingMs:10000}));});

import {actionDestination,savedChat,validAction} from '../shared/chatbot';
test('old configuration gains Shop Now once and respects subsequent removal',()=>{
 const old={...defaultChat,actionVersion:undefined,topics:defaultChat.topics.slice(1)};
 const upgraded=savedChat(old);
 assert.deepEqual(upgraded.topics[0].action,{label:'Shop Now',url:'/all-products'});
 assert.deepEqual(upgraded.topics.slice(1),old.topics);
 delete upgraded.topics[0].action;
 assert.equal(savedChat(upgraded).topics[0].action,undefined);
 upgraded.topics.shift();
 assert.deepEqual(savedChat(upgraded).topics,old.topics);
});
test('legacy customized reply is preserved and nested actions survive publishing',()=>{
 const old=structuredClone(defaultChat);
 delete old.actionVersion;
 const first=old.topics[0];
 first.answer='My existing instructions';
 delete first.action;
 const c=savedChat(old);
 assert.equal(c.topics.length,old.topics.length);
 assert.equal(c.topics[0].answer,first.answer);
 assert.equal(c.topics[0].action?.url,'/all-products');
 const path=['issues','delivery','delay'];
 const topic=resolvePath(c.topics,path).at(-1)!;
 topic.action={label:' Track order ',url:'https://jamebouquets.in/track-order?from=chat#orders'};
 const published=publicChat(validateChat(c));
 assert.deepEqual(resolvePath(published.topics,path).at(-1)?.action,{label:'Track order',url:'/track-order?from=chat#orders'});
 assert.equal(published.topics[1].action,undefined);
});
test('rejects unsafe links, empty and partial buttons',()=>{
 for(const url of ['//example.com','/\\example.com','javascript:alert(1)','data:text/html,hello','http://example.com','https://a@b.com','https://jamebouquets.in//example.com','/a\nb','shop','']){
   assert.equal(actionDestination(url),null,url);
 }
 assert.equal(actionDestination('https://example.com/path'),'https://example.com/path');
 assert.equal(validAction({label:' ',url:'/shop'}),null);
 const c=structuredClone(defaultChat);
 c.topics[0].action={label:'Shop',url:''};
 assert.throws(()=>validateChat(c),/Enter button/);
});

import {MAX_BUTTONS,replyActions,withReplyActions} from '../shared/chatbot';
test('multiple reply buttons preserve order, promote the next button and allow removing all',()=>{
 const config=structuredClone(defaultChat);
 const shop=config.topics[0].action!;
 const signup={label:'Sign Up',url:'/signup'},track={label:'Track Order',url:'/track-order'};
 const cycle=(actions:typeof shop[])=>{
   config.topics[0]=withReplyActions(config.topics[0],actions);
   return publicChat(savedChat(JSON.parse(JSON.stringify(validateChat(config))))).topics[0];
 };
 assert.deepEqual(replyActions(cycle([shop,signup,track])),[shop,signup,track]);
 assert.deepEqual(cycle([track,shop]).action,track);
 assert.deepEqual(replyActions(cycle([shop])),[shop]);
 assert.deepEqual(replyActions(cycle([])),[]);
});
test('nested button validation includes later buttons and enforces count',()=>{
 const config=structuredClone(defaultChat);
 const topic=config.topics[1].children[0];
 const action={label:'Shop',url:'/all-products'};
 topic.action=action;
 topic.extraActions=[action,{label:'Invalid',url:'javascript:alert(1)'}];
 assert.throws(()=>validateChat(config),/button 3/);
 topic.extraActions=Array(MAX_BUTTONS-1).fill(action);
 assert.equal(replyActions(validateChat(config).topics[1].children[0]).length,MAX_BUTTONS);
 topic.extraActions.push(action);
 assert.throws(()=>validateChat(config),/button count/);
});
