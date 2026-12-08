/** Fee on discounted merchandise plus delivery, excluding the fee itself. */
export function calculateCodCharge(amount:number):number {
 if(!Number.isFinite(amount)||amount<=0)return 0;
 return Math.min(40,Math.max(10,Math.round(amount*2)/100));
}
