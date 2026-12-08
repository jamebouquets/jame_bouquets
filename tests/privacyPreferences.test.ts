import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPrivacyPreference,readPrivacyPreference,PRIVACY_PREFERENCE_VERSION,SESSION_REPLAY_ENABLED} from '../shared/privacyPreferences';
test('privacy preferences default to no valid choice',()=>{
  for(const value of [null,'bad','{}','{"choice":"optional"}'])assert.equal(readPrivacyPreference(value,100),null);
});
test('reject and allow are saved independently of order acceptance',()=>{
  for(const choice of ['essential','optional'] as const){
    const value=createPrivacyPreference(choice,100);
    assert.deepEqual(readPrivacyPreference(JSON.stringify(value),101),value);
  }
});
test('expired, future and old-version choices require fresh preference',()=>{
  const value=createPrivacyPreference('optional',100);
  assert.equal(readPrivacyPreference(JSON.stringify(value),99),null);
  assert.equal(readPrivacyPreference(JSON.stringify(value),100+180*86400000),null);
  assert.equal(readPrivacyPreference(JSON.stringify({...value,version:PRIVACY_PREFERENCE_VERSION+'-old'}),101),null);
});
test('recording remains disabled even when optional preference is stored',()=>{
  assert.equal(SESSION_REPLAY_ENABLED,false);
});
