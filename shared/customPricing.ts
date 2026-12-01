// Configurable custom-order estimate used by the storefront and API.
export type CustomWrapperType = 'paper' | 'net' | 'waterproof' | 'mixed' | 'other';
export type CustomDecorationKey = 'gypsy' | 'glitter' | 'customMessage' | 'customDecoration';
export interface CustomCostRange { id: string; minFlowers: number; maxFlowers: number; cost: number; }
export interface CustomPricingSettings {
  perFlowerPrice: number;
  deliveryFee: number;
  minMarkupPercent: number;
  maxMarkupPercent: number;
  wrapperCosts: Record<CustomWrapperType, CustomCostRange[]>;
  decorationCosts: Record<CustomDecorationKey, CustomCostRange[]>;
}
const range = (id: string, minFlowers = 1, maxFlowers = 100, cost = 0): CustomCostRange => ({ id, minFlowers, maxFlowers, cost });
export const DEFAULT_CUSTOM_PRICING: CustomPricingSettings = {
  perFlowerPrice: 5, deliveryFee: 0, minMarkupPercent: 0, maxMarkupPercent: 20,
  wrapperCosts: {
    paper: [range('paper-1-6', 1, 6, 40), range('paper-45-55', 45, 55, 450)],
    net: [range('net-default')], waterproof: [range('waterproof-default')],
    mixed: [range('mixed-default')], other: [range('other-default')],
  },
  decorationCosts: {
    gypsy: [range('gypsy-default')], glitter: [range('glitter-default')],
    customMessage: [range('message-default')], customDecoration: [range('decoration-default')],
  },
};
export function sanitizeCustomPricing(raw: any): CustomPricingSettings {
  const defaults = DEFAULT_CUSTOM_PRICING;
  const normalize = (value: any, fallback: CustomCostRange[]) => {
    if (!Array.isArray(value)) return fallback;
    return value.slice(0, 40).map((item, index) => ({
      id: String(item?.id || 'range-' + index).slice(0, 80),
      minFlowers: Math.max(1, Math.min(100, Math.trunc(Number(item?.minFlowers) || 1))),
      maxFlowers: Math.max(1, Math.min(100, Math.trunc(Number(item?.maxFlowers) || 100))),
      cost: Math.max(0, Math.min(1000000, Number(item?.cost) || 0)),
    })).filter(item => item.maxFlowers >= item.minFlowers);
  };
  const wrappers = {} as CustomPricingSettings['wrapperCosts'];
  (Object.keys(defaults.wrapperCosts) as CustomWrapperType[]).forEach(key => { wrappers[key] = normalize(raw?.wrapperCosts?.[key], defaults.wrapperCosts[key]); });
  const decorations = {} as CustomPricingSettings['decorationCosts'];
  (Object.keys(defaults.decorationCosts) as CustomDecorationKey[]).forEach(key => { decorations[key] = normalize(raw?.decorationCosts?.[key], defaults.decorationCosts[key]); });
  const low = Math.max(0, Math.min(300, Number(raw?.minMarkupPercent) || 0));
  const high = Math.max(low, Math.min(300, Number(raw?.maxMarkupPercent) || 0));
  return {
    perFlowerPrice: Math.max(0, Math.min(100000, Number(raw?.perFlowerPrice) || 0)),
    deliveryFee: Math.max(0, Math.min(100000, Number(raw?.deliveryFee) || 0)),
    minMarkupPercent: low, maxMarkupPercent: high,
    wrapperCosts: wrappers, decorationCosts: decorations,
  };
}
export interface CustomEstimateInput { flowers: number; wrapperType: CustomWrapperType; decorations: Record<CustomDecorationKey, boolean>; }
export function estimateCustomOrder(input: CustomEstimateInput, rawPricing: CustomPricingSettings, deliveryFee = 0) {
  const pricing = sanitizeCustomPricing(rawPricing);
  const getCost = (rules: CustomCostRange[]) => rules.find(row => input.flowers >= row.minFlowers && input.flowers <= row.maxFlowers)?.cost;
  const wrapper = getCost(pricing.wrapperCosts[input.wrapperType]);
  const selectedDecorations = (Object.keys(input.decorations) as CustomDecorationKey[]).filter(key => input.decorations[key]);
  const costs = selectedDecorations.map(key => getCost(pricing.decorationCosts[key]));
  if (wrapper === undefined || costs.some(cost => cost === undefined)) return { ready: false, minimum: 0, maximum: 0, materials: 0, delivery: deliveryFee };
  const materials = input.flowers * pricing.perFlowerPrice + wrapper + costs.reduce((sum, cost) => sum + (cost || 0), 0);
  const delivery = Math.max(0, Number(deliveryFee) || 0);
  const minimum = Math.ceil(materials * (1 + pricing.minMarkupPercent / 100) + delivery);
  const maximum = Math.ceil(materials * (1 + pricing.maxMarkupPercent / 100) + delivery);
  return { ready: true, minimum, maximum, materials, delivery };
}

// Kept for the retired home-page builder while stored site content can still reference it.
export type WrapperType = 'paper' | 'net';
export interface CustomQuoteInput {
  flowers: number; wrappers: number; wrapperType: WrapperType;
  gypsy: boolean; glitter: boolean; deliveryDate: string;
}
export function minimumWrappers(flowers: number): number {
  return Math.ceil(flowers / 10) * 2;
}
export function gypsyCount(flowers: number): number {
  return Math.ceil(flowers / 10);
}
export function glitterUnits(flowers: number): number {
  return Math.ceil(flowers / 20);
}
export function indiaDate(daysFromToday = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const fields = Object.fromEntries(today.map(part => [part.type, part.value]));
  return new Date(Date.UTC(Number(fields.year), Number(fields.month) - 1, Number(fields.day) + daysFromToday))
    .toISOString().slice(0, 10);
}
export function leadDays(deliveryDate: string): number {
  const today = Date.parse(indiaDate() + 'T00:00:00Z');
  const desired = Date.parse(deliveryDate + 'T00:00:00Z');
  if (!Number.isFinite(desired)) return -1;
  return Math.round((desired - today) / 86400000);
}
export function urgencyFee(days: number): number {
  if (days < 7) return 0; // Invalid dates are rejected separately.
  if (days <= 15) return 70;
  if (days <= 22) return 45;
  if (days <= 29) return 20;
  return 0;
}
export function estimateCustomBouquet(input: CustomQuoteInput) {
  const flowers = input.flowers;
  const wrappers = input.wrappers;
  const wrapperMin = input.wrapperType === 'net' ? 60 : 15;
  const wrapperMax = input.wrapperType === 'net' ? 90 : 25;
  const decorations = (input.gypsy ? gypsyCount(flowers) * 20 : 0)
    + (input.glitter ? glitterUnits(flowers) * 10 : 0);
  const urgency = urgencyFee(leadDays(input.deliveryDate));
  return {
    minimum: flowers * 25 + wrappers * wrapperMin + decorations + urgency,
    maximum: flowers * 35 + wrappers * wrapperMax + decorations + urgency,
    urgency,
  };
}
