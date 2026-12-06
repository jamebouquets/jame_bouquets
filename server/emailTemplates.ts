import {ORDER_MAIL_LABELS,type OrderMailEvent} from '../shared/orderMail';
import {productSizeFor, PRODUCT_SIZE_LABELS} from '../shared/productSizes';
const brand='#650c2c',ink='#292326',muted='#74666c',site='https://jamebouquets.in';
const support='mail@jamebouquets.in';
export const escapeEmail=(v:unknown)=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
function imageUrl(value:unknown,fallback=''){try{const u=new URL(String(value),site);return u.protocol==='https:'&&['res.cloudinary.com','jamebouquets.in','www.jamebouquets.in','jamebouquets.vercel.app'].includes(u.hostname)&&!u.username&&!u.password&&/\.(png|jpe?g|webp|gif|avif)(?:$)/i.test(u.pathname)?u.href:fallback;}catch{return fallback;}}
const rupees=(v:unknown)=>'₹'+(typeof v==='number'&&Number.isFinite(v)?v:0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const p=(s:string)=>'<p style="margin:0 0 17px;font-size:15px;line-height:1.65;color:'+ink+'">'+s+'</p>';
const heading=(s:string)=>'<h1 style="margin:0 0 18px;font-size:28px;line-height:1.25;font-weight:400;color:'+brand+'">'+s+'</h1>';
function frame(body:string,logo?:unknown,preview=''){
 const logoSrc=imageUrl(logo,site+'/favicon.png');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jame Bouquets</title></head><body style="margin:0;padding:0;background:#f6f3f4;font-family:Arial,Helvetica,sans-serif;color:'+ink+'"><span style="display:none;max-height:0;overflow:hidden;opacity:0">'+escapeEmail(preview)+'</span><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f3f4"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #e8dfe3;border-top:5px solid '+brand+'"><tr><td style="padding:26px 24px 20px;border-bottom:1px solid #eee6e9"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="padding-right:12px"><img src="'+escapeEmail(logoSrc)+'" alt="Jame Bouquets logo" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:contain;border:0"></td><td><span style="font-size:21px;font-weight:400;letter-spacing:.3px;color:'+brand+'">Jame Bouquets</span><br><span style="font-size:11px;letter-spacing:1.2px;color:'+muted+'">HANDMADE GIFTS · INDIA</span></td></tr></table></td></tr><tr><td style="padding:28px 24px">'+body+'</td></tr><tr><td style="padding:22px 24px;background:#faf7f8;border-top:1px solid #eee6e9;font-size:12px;line-height:1.8;color:'+muted+'">Jame Bouquets<br>Berhampore, Murshidabad, West Bengal<br><a href="'+site+'" style="color:'+brand+'">jamebouquets.in</a> &nbsp;·&nbsp; <a href="mailto:'+support+'" style="color:'+brand+'">Contact us</a><br>All India delivery · subject to PIN serviceability</td></tr></table></td></tr></table></body></html>';
}
export function otpEmail(kind:'signup'|'recovery',code:string,logo?:unknown,name?:string){
 if(!/^\d{6}$/.test(code))throw Error('Invalid verification code');
 const signup=kind==='signup',minutes=signup?10:5;
 const title=signup?'Verify your email address':'Reset your password';
 const subject=signup?'Verify your Jame Bouquets account':'Jame Bouquets password recovery';
 const body=heading(title)+p(name?'Hello '+escapeEmail(name)+',':'Hello,')+p(signup?'Welcome to Jame Bouquets. Enter the verification code below to complete your registration.':'We received a request to reset your Jame Bouquets account password. Enter the code below to continue.')+
 '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;background:#fbf6f8;border:1px solid #e4cfd7"><tr><td align="center" style="padding:24px 10px"><div style="font-size:11px;letter-spacing:2px;color:'+brand+'">VERIFICATION CODE</div><div style="margin:12px 0;font-size:34px;letter-spacing:6px;font-weight:400;color:'+brand+'">'+code+'</div><div style="font-size:12px;color:'+muted+'">Expires in '+minutes+' minutes</div></td></tr></table>'+
 p('If you did not request this code, you can ignore this email.')+'<p style="margin:0;font-size:13px;line-height:1.6;color:'+muted+'">Never share your OTP with anyone. Our team will never ask for it. This is an automated email; please do not reply.</p>';
 return {subject,html:frame(body,logo,'Your secure Jame Bouquets verification code'),text:title+'\n\nYour code: '+code+'\nExpires in '+minutes+' minutes. Never share your OTP. If you did not request this code, ignore this email.\n'+site};
}
export function orderEmail(order:any,logo?:unknown,kind:'placed'|'paid'='placed'){
 const c=order.customer||{},payment=order.payment||{},verified=payment.paymentStatus==='Verified',cod=payment.method==='COD';
 const reference=String(order.orderNumber||'');
 const tracking=site+'/?track='+encodeURIComponent(reference);
 const items=Array.isArray(order.items)?order.items:[];
 const bodyRows=items.map((item:any)=>{
  const b=item.bouquet||{},qty=Number(item.quantity)||0,price=Number(b.price)||0,src=imageUrl(b.imageUrl);
  const size=item.selectedSize?(productSizeFor(b,item.selectedSize)?.name||PRODUCT_SIZE_LABELS[item.selectedSize as keyof typeof PRODUCT_SIZE_LABELS]||''):'';
  return '<tr><td valign="top" style="padding:14px 8px 14px 0;border-bottom:1px solid #eee6e9">'+(src?'<img src="'+escapeEmail(src)+'" alt="" width="64" height="64" style="width:64px;height:64px;object-fit:cover;display:block;border:0;margin-bottom:7px">':'')+'<span style="font-size:14px;color:'+ink+'">'+escapeEmail(b.title)+'</span>'+(size?'<br><span style="font-size:12px;color:'+muted+'">'+escapeEmail(size)+'</span>':'')+'</td><td valign="middle" align="center" style="font-size:13px;padding:14px 4px;border-bottom:1px solid #eee6e9">'+qty+'</td><td valign="middle" align="right" style="font-size:13px;padding:14px 4px;border-bottom:1px solid #eee6e9">'+rupees(price)+'</td><td valign="middle" align="right" style="font-size:13px;padding:14px 0 14px 4px;border-bottom:1px solid #eee6e9">'+rupees(price*qty)+'</td></tr>';
 }).join('');
 const line=(label:string,value:string,bold=false)=>'<tr><td style="padding:6px 0;font-size:13px;color:'+muted+'">'+label+'</td><td align="right" style="padding:6px 0;font-size:'+(bold?'20':'14')+'px;color:'+brand+';font-weight:'+(bold?'600':'400')+'">'+value+'</td></tr>';
 const discount=Number(order.discountAmount)||0,fee=Number(order.deliveryFee)||0,codFee=Number(order.codHandlingCharge)||0,total=Number(order.totalAmount)||0;
 const title=kind==='paid'?'Payment received':'Your order is confirmed';
 const date=new Date(order.createdAt);const placed=Number.isFinite(date.getTime())?date.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'long',year:'numeric'}):'';
 const body=heading(title)+p('Hello '+escapeEmail(c.fullName||'there')+',')+p(kind==='paid'?'We have confirmed receipt of your payment. Thank you for shopping with Jame Bouquets.':'Thank you for shopping with Jame Bouquets. We have received your order and will prepare your handmade gifts with care.')+
 '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fbf6f8;margin:22px 0"><tr><td style="padding:15px;font-size:12px;color:'+muted+'">ORDER ID<br><span style="font-size:17px;color:'+brand+'">'+escapeEmail(reference)+'</span><br>'+escapeEmail(placed)+'</td><td align="right" style="padding:15px;font-size:12px;color:'+muted+'">PAYMENT<br><span style="font-size:15px;color:'+brand+'">'+(verified?'Paid':cod?'Cash on delivery':'Awaiting payment')+'</span></td></tr></table>'+
 '<h2 style="font-size:17px;font-weight:400;color:'+brand+';margin:26px 0 10px">Order details</h2><table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse"><thead><tr style="color:'+muted+';font-size:11px"><th align="left" style="font-weight:400;padding:8px 0;border-bottom:1px solid #ddd1d6">Product</th><th style="font-weight:400;border-bottom:1px solid #ddd1d6">Qty</th><th align="right" style="font-weight:400;border-bottom:1px solid #ddd1d6">Unit price</th><th align="right" style="font-weight:400;border-bottom:1px solid #ddd1d6">Amount</th></tr></thead><tbody>'+bodyRows+'</tbody></table>'+
 '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0">'+line('Subtotal',rupees(order.subtotal))+(discount>0?line('Coupon discount'+(order.couponCode?' ('+escapeEmail(order.couponCode)+')':''),'−'+rupees(discount)):'')+line('Delivery',fee===0?'Free':rupees(fee))+(codFee>0?line('COD fee',rupees(codFee)):'')+line('Order total',rupees(total),true)+line(verified?'Amount paid':'Amount payable',rupees(total),true)+'</table>'+
 '<div style="padding:14px;background:#f8f5f6;margin-bottom:20px;font-size:13px;line-height:1.6;color:'+ink+'">'+(verified?'Payment confirmed. No further payment is due.':cod?'Pay the amount shown above when your parcel arrives.':'Our team will contact you to arrange prepaid payment before dispatch.')+' Never share your OTP with anyone.</div>'+
 '<h2 style="font-size:17px;font-weight:400;color:'+brand+';margin:24px 0 10px">Delivery address</h2>'+p([c.fullName,c.deliveryAddress,c.city,c.pincode,c.phone].filter(Boolean).map(escapeEmail).join('<br>'))+
 '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0"><tr><td bgcolor="'+brand+'" style="border-radius:3px"><a href="'+escapeEmail(tracking)+'" style="display:inline-block;padding:14px 24px;color:#fff;text-decoration:none;font-size:14px">Track your order</a></td></tr></table><p style="font-size:12px;line-height:1.6;color:'+muted+'">Sign in using the email used at checkout to see delivery updates. This is an order summary'+(verified?' and payment acknowledgement':' (not a paid receipt)')+', not a GST tax invoice.</p>';
 const text=title+'\nOrder: '+reference+'\n'+items.map((i:any)=>String(i.bouquet?.title||'Product')+' × '+i.quantity+' — '+rupees(Number(i.bouquet?.price)*Number(i.quantity))).join('\n')+'\nSubtotal: '+rupees(order.subtotal)+(discount?'\nCoupon '+String(order.couponCode||'')+': −'+rupees(discount):'')+'\nDelivery: '+rupees(fee)+(codFee?'\nCOD fee: '+rupees(codFee):'')+'\n'+(verified?'Paid: ':'Payable: ')+rupees(total)+'\nTrack: '+tracking+'\nQuestions: '+support;
 return {subject:'Jame Bouquets | '+(kind==='paid'?'Payment received':'Order confirmation')+' · '+reference,html:frame(body,logo,title+' · '+reference),text};
}

export function orderStatusEmail(order:any,event:OrderMailEvent,logo?:unknown){
 if(event==='confirmed'){
  const safe=order.orderType==='Custom'?{...order,items:(order.items||[]).map((i:any)=>({...i,bouquet:{...i.bouquet,title:'Custom bouquet',imageUrl:''}}))}:order;
  return orderEmail(safe,logo);
 }
 const reference=String(order.orderNumber||''),title=ORDER_MAIL_LABELS[event],tracking=site+'/?track='+encodeURIComponent(reference);
 const claim=order.refundRequest?.status==='Refund Completed'?order.refundRequest:order.delayedCancellation?.status==='Refund Completed'?order.delayedCancellation:null;
 const sentences:Record<Exclude<OrderMailEvent,'confirmed'>,string>={
 shipped:'Your parcel has been dispatched. Track your order for the latest delivery information.',
 delivered:'Your order has been marked delivered. Thank you for choosing Jame Bouquets! If something is wrong, please contact support.',
 cancelled:'Your order has been cancelled. Any applicable refund will be processed separately. Check your order for its current status.',
 delivery_failed:'Delivery could not be completed. Please check your tracking details and contact our support team if assistance is needed.',
 refund_completed:'Your refund has been recorded as completed. Please check your original refund destination. Bank processing times may vary.'
 };
 const info=sentences[event],lines:string[]=[];
 if(event==='shipped'&&order.courierShipment?.waybill)lines.push('Tracking reference: '+String(order.courierShipment.waybill));
 if(event==='refund_completed'&&claim){if(Number.isFinite(claim.amount))lines.push('Refund amount: '+rupees(claim.amount));if(claim.transactionRef)lines.push('Transaction reference: '+String(claim.transactionRef));if(claim.transferredAt){const d=new Date(claim.transferredAt);if(Number.isFinite(d.getTime()))lines.push('Transfer date: '+d.toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}));}}
 const body=heading(title)+p('Hello '+escapeEmail(order.customer?.fullName||'there')+',')+p(info)+p('Order reference: <strong>'+escapeEmail(reference)+'</strong>')+lines.map(l=>p(escapeEmail(l))).join('')+p('<a href="'+escapeEmail(tracking)+'" style="color:'+brand+'">View your order</a>')+p('For help, email <a href="mailto:'+support+'">'+support+'</a>.');
 return {subject:'Jame Bouquets | '+title+' · '+reference,html:frame(body,logo,title+' · '+reference),text:[title,info,'Order: '+reference,...lines,'Track: '+tracking,'Support: '+support].join('\n')};
}
