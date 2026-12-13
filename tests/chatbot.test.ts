
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultChat,validateChat,publicChat,resolvePath} from '../shared/chatbot';
test('default config and nested delivery path',()=>{const c=validateChat(defaultChat);assert.equal(resolvePath(c.topics,['issues','delivery','delay']).at(-1)?.label,'Delivery delay');});
test('disabled topics are hidden and cannot resolve',()=>{const c=structuredClone(defaultChat);c.topics[1].enabled=false;assert.equal(publicChat(c).topics.some(t=>t.id==='issues'),false);assert.throws(()=>resolvePath(c.topics,['issues']));});
test('reject duplicate IDs and invalid settings',()=>{const c=structuredClone(defaultChat);c.topics.push(c.topics[0]);assert.throws(()=>validateChat(c));assert.throws(()=>validateChat({...defaultChat,typingMs:10000}));});
