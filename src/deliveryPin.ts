export function deliveryPinFor(userId?:string, savedPin='') {
  try {
    const pin = userId ? sessionStorage.getItem('jb_delivery_pin:'+userId) : localStorage.getItem('jb_delivery_pin');
    if (pin && /^[1-9]\d{5}$/.test(pin)) return pin;
  } catch {}
  return savedPin;
}

export function rememberDeliveryPin(userId:string|undefined, pin:string) {
  try {
    const storage = userId ? sessionStorage : localStorage;
    const key = userId ? 'jb_delivery_pin:'+userId : 'jb_delivery_pin';
    if (/^[1-9]\d{5}$/.test(pin)) storage.setItem(key,pin);
    else storage.removeItem(key);
  } catch {}
}
