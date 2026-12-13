export const MIN_PAYMENT_HOURS = 48;
export const MAX_PAYMENT_HOURS = 72;
const HOUR = 3_600_000;

export function validPaymentHours(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= MIN_PAYMENT_HOURS && value <= MAX_PAYMENT_HOURS;
}

export function paymentHoursFor(value: unknown) {
  return validPaymentHours(value) ? value : MAX_PAYMENT_HOURS;
}

// Extensions are whole hours and share one limit measured from placement.
export function extensionHoursLeft(created: string, expires: string, now = Date.now()) {
  const start = Date.parse(created);
  const end = Date.parse(expires);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end <= now) return 0;
  return Math.max(0, Math.floor((start + MAX_PAYMENT_HOURS * HOUR - end) / HOUR));
}
