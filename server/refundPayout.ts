import crypto from 'node:crypto';
import type {Db,ClientSession} from 'mongodb';
import {payoutMask,type RefundPayout} from '../shared/refundPayout';
function key(){const value=process.env.REFUND_PAYOUT_ENCRYPTION_KEY?.trim()||'';const b=Buffer.from(value,'base64');if(b.length!==32||!value)throw Error('Refund payout encryption is not configured');return b;}
export async function savePrivatePayout(db:Db,order:any,p:RefundPayout,session:ClientSession){
 const id=String(order._id),version=crypto.randomUUID(),iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key(),iv);cipher.setAAD(Buffer.from(id+':'+version));const data=Buffer.concat([cipher.update(JSON.stringify(p),'utf8'),cipher.final()]);
 await db.collection('refund_payouts').replaceOne({orderKey:id},{orderKey:id,version,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:data.toString('base64'),updatedAt:new Date().toISOString()},{upsert:true,session});
 return {version,method:p.method,masked:payoutMask(p),updatedAt:new Date().toISOString()};
}
export async function readPrivatePayout(db:Db,order:any){const id=String(order._id),version=order.refundPayout?.version;if(!version)return null;const row=await db.collection('refund_payouts').findOne({orderKey:id,version});if(!row)return null;const decipher=crypto.createDecipheriv('aes-256-gcm',key(),Buffer.from(row.iv,'base64'));decipher.setAAD(Buffer.from(id+':'+version));decipher.setAuthTag(Buffer.from(row.tag,'base64'));return JSON.parse(Buffer.concat([decipher.update(Buffer.from(row.ciphertext,'base64')),decipher.final()]).toString('utf8')) as RefundPayout;}
export async function erasePrivatePayout(db:Db,order:any){if(order.refundPayout?.version)await db.collection('refund_payouts').deleteOne({orderKey:String(order._id),version:order.refundPayout.version});}
