import {createHash} from 'node:crypto';

export const catalogueFields=['id','updatedAt','stockLeft','inStock','price'];
export const orderFields=['id','updatedAt','status','orderMailState','payment.paymentStatus','payment.submittedAt','courierShipment.trackingCode'];

export function pollRevision(rows:any[],fields:string[]) {
  const entries=rows.map(row=>JSON.stringify(fields.map(field=>field.split('.').reduce((obj,key)=>obj?.[key],row))));
  return createHash('sha256').update(JSON.stringify(entries.sort())).digest('hex');
}

export async function unchanged(collection:any,known:unknown,fields:string[]){
  if(typeof known!=='string'||!/^[a-f0-9]{64}$/.test(known))return false;
  const projection={_id:0,...Object.fromEntries(fields.map(field=>[field,1]))};
  return pollRevision(await collection.find({},{projection}).toArray(),fields)===known;
}
