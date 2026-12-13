export function completeAddress(parts:{houseNumber:string;streetLocality:string;landmark:string}, combined:boolean) {
  if (!parts.streetLocality.trim() || (!combined && !parts.houseNumber.trim())) return '';
  return [parts.houseNumber,parts.streetLocality,parts.landmark].map(v=>v.trim()).filter(Boolean).join(', ');
}

export function canOrderForPin(pin:string, checked:string, current:string) {
  return !pin || (/^[1-9]\d{5}$/.test(pin) && checked===current);
}
