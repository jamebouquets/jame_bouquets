export const AUDIENCES=['website','manual','both'] as const;
export type MarketingAudience=typeof AUDIENCES[number];
export function validAudience(value:unknown):value is MarketingAudience{return value==='website'||value==='manual'||value==='both';}
export function audienceListIds(value:unknown,website:number,manual:number){
 if(!validAudience(value)||!Number.isSafeInteger(website)||!Number.isSafeInteger(manual)||website<1||manual<1||website===manual)throw Error('Invalid marketing audience configuration.');
 return value==='website'?[website]:value==='manual'?[manual]:[website,manual];
}
