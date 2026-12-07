export type CampaignFields={name:string;subject:string;heading:string;message:string;imageUrl:string;buttonText:string;buttonUrl:string;coupon:string};
function string(v:unknown,max:number){return typeof v==='string'&&v.trim().length<=max?v.trim():null;}
function https(v:string){if(!v)return true;try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function campaignFields(input:unknown):CampaignFields|null{
 if(!input||typeof input!=='object')return null;
 const v=input as Record<string,unknown>;
 const name=string(v.name,100),subject=string(v.subject,150),heading=string(v.heading,150),message=string(v.message,5000),imageUrl=string(v.imageUrl??'',1500),buttonText=string(v.buttonText??'',80),buttonUrl=string(v.buttonUrl??'',1500),coupon=string(v.coupon??'',80);
 if(!name||!subject||!heading||!message||[imageUrl,buttonText,buttonUrl,coupon].some(x=>x===null)||/[{}\r\n]/.test(subject)||!https(imageUrl!)||!https(buttonUrl!)||Boolean(buttonText)!==Boolean(buttonUrl))return null;
 return {name,subject,heading,message,imageUrl:imageUrl!,buttonText:buttonText!,buttonUrl:buttonUrl!,coupon:coupon!};
}
const escape=(v:string)=>v.replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]||c));
export function campaignHtml(v:CampaignFields,preview=false){
 const e=escape;
 return '<!doctype html><html><body style="margin:0;background:#f7f3f1;font:16px Arial,sans-serif;color:#34232a"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 10px"><table role="presentation" width="100%" style="max-width:600px;background:#fff"><tr><td style="padding:30px;text-align:center"><p style="letter-spacing:3px;font-size:12px;color:#741b42">JAME BOUQUETS</p>'+(v.imageUrl?'<img alt="" width="540" style="display:block;width:100%;height:auto;margin:20px auto" src="'+e(v.imageUrl)+'">':'')+'<h1 style="font-size:28px;font-weight:500">'+e(v.heading)+'</h1><p style="line-height:1.7">'+e(v.message).replace(/\r?\n/g,'<br>')+'</p>'+(v.coupon?'<p style="border:1px dashed #741b42;padding:16px">Coupon: <strong>'+e(v.coupon)+'</strong></p>':'')+(v.buttonText?'<p style="margin:30px 0"><a style="background:#741b42;color:white;padding:14px 24px;text-decoration:none;display:inline-block" href="'+(preview?'#':e(v.buttonUrl))+'">'+e(v.buttonText)+'</a></p>':'')+'<hr style="border:0;border-top:1px solid #eee"><p style="font-size:12px;color:#6b6065">Jame Bouquets · Berhampore, West Bengal, India<br>mail@jamebouquets.in<br>You received this email because you subscribed to offers.<br><a href="'+(preview?'#':'{{ unsubscribe }}')+'">Unsubscribe</a></p></td></tr></table></td></tr></table></body></html>';
}
