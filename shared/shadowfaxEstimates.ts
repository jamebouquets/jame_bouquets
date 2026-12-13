type Request = (path:string, body?:Record<string,unknown>) => Promise<any>;

// One in-flight request per key. Rejections are never retained.
function memoize<T>(limit:number, ttl:number) {
  const cache = new Map<string,{expires:number, value:Promise<T>}>();
  return (key:string, fresh:boolean, fetchValue:()=>Promise<T>) => {
    const hit = cache.get(key);
    if (hit && (hit.expires === Infinity || (!fresh && hit.expires > Date.now()))) return hit.value;
    if (!hit && cache.size >= limit) cache.delete(cache.keys().next().value!);
    const entry = {expires:Infinity, value:fetchValue()};
    cache.set(key,entry);
    entry.value.then(() => { entry.expires = Date.now()+ttl; }, () => {
      if (cache.get(key) === entry) cache.delete(key);
    });
    return entry.value;
  };
}

export function shadowfaxEstimates(request:Request, environment:()=>string, pickup:()=>string) {
  const coverage = memoize<boolean>(1000, 30*60_000);
  const rates = memoize<number>(500, 5*60_000);
  async function serviceable(pin:string, fresh=false) {
    const origin = pickup();
    const checks = [['seller_pickup',origin,'Marketplace'],['seller_delivery',origin,'RTS'],['customer_delivery',pin,'Regular']];
    const results = await Promise.all(checks.map(([service,pincode,tier]) =>
      coverage([environment(),service,pincode].join(':'),fresh,async()=>{
        const data = await request('/v1/clients/serviceability/?'+new URLSearchParams({service,pincodes:pincode}));
        if (!Array.isArray(data)) throw Error('SHADOWFAX_INVALID_COVERAGE');
        return data.some(row=>String(row?.code)===pincode && Array.isArray(row.services) && row.services.includes(tier));
      })
    ));
    return results.every(Boolean);
  }

  async function charge(pin:string, grams:number, fresh:boolean, freeStandard:boolean) {
    if (!await serviceable(pin,fresh)) throw Error('COURIER_PIN_UNSERVICEABLE');
    if (freeStandard) return null; // Actual carrier cost is obtained at fulfilment.
    const origin = pickup();
    return rates([environment(),origin,pin,grams].join(':'),fresh,async()=>{
      const raw = await request('/v1/clients/rate_calculator/',{origin_pincode:Number(origin),destination_pincode:Number(pin),weight:grams/1000,service:'forward'});
      if(raw?.message!=='Success'||raw.shipping_rate==null||raw.gst==null||String(raw.shipping_rate).trim()===''||String(raw.gst).trim()==='')throw Error('COURIER_RATE_UNAVAILABLE');
      const rate=Number(raw.shipping_rate),gst=Number(raw.gst);
      if(!Number.isFinite(rate)||!Number.isFinite(gst)||rate<=0||gst<0)throw Error('COURIER_RATE_UNAVAILABLE');
      return Math.ceil(Math.round((rate+gst)*100)/100);
    });
  }
  return {serviceable,charge};
}
