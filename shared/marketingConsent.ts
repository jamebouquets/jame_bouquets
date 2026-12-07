export const MARKETING_CONSENT_VERSION = '2026-12-07-v1';
export type MarketingPreference = { subscribed:boolean; recordedAt:string; version:string; source:'signup'|'profile'|'brevo'; resubscribeRequestedAt?:string };
export function recordMarketingPreference(value:unknown,source:MarketingPreference['source'],now=new Date()):MarketingPreference|null {
  if(typeof value !== 'boolean')return null;
  return {subscribed:value, recordedAt:now.toISOString(),version:MARKETING_CONSENT_VERSION,source};
}
export function marketingSubscribed(value:unknown):boolean {
  return !!value && typeof value==='object' && (value as Partial<MarketingPreference>).subscribed===true && (value as Partial<MarketingPreference>).version===MARKETING_CONSENT_VERSION;
}

// Explicit renewed consent is recorded without overriding a provider suppression.
export function recordResubscribeRequest(now=new Date()):MarketingPreference{return {...recordMarketingPreference(false,'profile',now)!,resubscribeRequestedAt:now.toISOString()};}
