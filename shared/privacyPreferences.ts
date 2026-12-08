// This version is independent of order/terms acceptance. Change it before
// introducing any optional tracking or changing its purpose/provider.
export const PRIVACY_PREFERENCE_VERSION = '2026-12-08-v1';
export const PRIVACY_STORAGE_KEY = 'jb.privacy.preferences';
export const PRIVACY_OPEN_EVENT = 'jb:privacy-settings';
export type PrivacyChoice = 'essential' | 'optional';
export type PrivacyPreference = {version: string; choice: PrivacyChoice; savedAt: number};
const MAX_AGE = 180 * 24 * 60 * 60 * 1000;
export function readPrivacyPreference(raw: string | null, now = Date.now()): PrivacyPreference | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (value?.version !== PRIVACY_PREFERENCE_VERSION || !['essential','optional'].includes(value.choice) ||
        !Number.isFinite(value.savedAt) || value.savedAt > now || now-value.savedAt >= MAX_AGE) return null;
    return {version: PRIVACY_PREFERENCE_VERSION, choice: value.choice, savedAt: value.savedAt};
  } catch { return null; }
}
export function createPrivacyPreference(choice: PrivacyChoice, now = Date.now()): PrivacyPreference {
  return {version: PRIVACY_PREFERENCE_VERSION, choice, savedAt: now};
}
// No replay provider is configured or approved. A saved preference alone is
// never permission to activate a new provider; require fresh, specific consent.
export const SESSION_REPLAY_ENABLED = false;
