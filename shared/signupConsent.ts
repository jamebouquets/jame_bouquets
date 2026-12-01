export const SIGNUP_CONSENT_VERSION='2026-12-01-v1';
export type SignupConsent={adult:true;termsAccepted:true;privacyAccepted:true;version:string;acceptedAt:string};
export function validSignupConsent(value:unknown):boolean{
 if(!value||typeof value!=='object')return false;
 const v=value as Record<string,unknown>;
 return v.adult===true&&v.termsAccepted===true&&v.privacyAccepted===true&&v.version===SIGNUP_CONSENT_VERSION;
}
export function recordSignupConsent(value:unknown):SignupConsent|null{
 return validSignupConsent(value)?{adult:true,termsAccepted:true,privacyAccepted:true,version:SIGNUP_CONSENT_VERSION,acceptedAt:new Date().toISOString()}:null;
}
