import test from 'node:test';
import assert from 'node:assert/strict';
import {validSignupConsent,recordSignupConsent,SIGNUP_CONSENT_VERSION} from '../shared/signupConsent';
const valid={adult:true,termsAccepted:true,privacyAccepted:true,version:SIGNUP_CONSENT_VERSION};
test('all declarations must be explicit booleans and current version',()=>{assert.equal(validSignupConsent(valid),true);for(const k of ['adult','termsAccepted','privacyAccepted']){assert.equal(validSignupConsent({...valid,[k]:false}),false);assert.equal(validSignupConsent({...valid,[k]:'true'}),false);}assert.equal(validSignupConsent(null),false);assert.equal(validSignupConsent({...valid,version:'old'}),false);});
test('acceptance time is generated on server',()=>{const record=recordSignupConsent({...valid,acceptedAt:'fake'});assert.ok(record);assert.notEqual(record.acceptedAt,'fake');assert.ok(Number.isFinite(Date.parse(record.acceptedAt)));});
