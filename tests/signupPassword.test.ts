import {test} from 'node:test';
import assert from 'node:assert/strict';
import {signupPasswordRules,validSignupPassword} from '../shared/signupPassword';
test('live rules match the example',()=>{assert.deepEqual(signupPasswordRules('abcdef1').map(r=>r.met),[false,false,true,true,false])});
test('signup accepts all five requirements',()=>{assert.equal(validSignupPassword('Abcdef1!'),true);for(const p of ['abcdef1!','ABCDEF1!','Abcdef!!','Abcdef12','Ab1!','Abcdef1 ','Ab1!'+ 'a'.repeat(125)])assert.equal(validSignupPassword(p),false);assert.equal(validSignupPassword(null),false)});
