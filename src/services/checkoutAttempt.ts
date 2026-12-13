import { checkoutIntent } from '../../shared/checkoutRetry';

const pending = new Map<string,string>();
export async function checkoutAttempt(order:unknown) {
  const bytes = new TextEncoder().encode(checkoutIntent(order));
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const slot = 'jb-checkout-'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  let key = pending.get(slot);
  try { key ||= sessionStorage.getItem(slot) || undefined; } catch {}
  if (!key || !/^[a-f0-9]{64}$/.test(key)) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  }
  pending.set(slot,key);
  try { sessionStorage.setItem(slot,key); } catch {}
  return {key, complete(){
    if(pending.get(slot)===key) pending.delete(slot);
    try { if(sessionStorage.getItem(slot)===key) sessionStorage.removeItem(slot); } catch {}
  }};
}
