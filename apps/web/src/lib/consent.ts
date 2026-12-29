export const CONSENT_STORAGE_KEY = 'mdt-consent';
const CHANGED = 'mdt-consent-change';
const OPEN = 'mdt-consent-open';

export type ConsentChoice = 'accepted' | 'rejected';

export interface Consent {
  choice: ConsentChoice;
  updatedAt: string;
}

let memory: Consent | null = null;

export function readConsent(): Consent | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return memory;
    const parsed = JSON.parse(raw) as Partial<Consent>;
    if (parsed.choice !== 'accepted' && parsed.choice !== 'rejected') return null;
    return { choice: parsed.choice, updatedAt: String(parsed.updatedAt ?? '') };
  } catch {
    return memory;
  }
}

export function saveConsent(choice: ConsentChoice): Consent {
  const consent = { choice, updatedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
    memory = null;
  } catch {
    memory = consent;
  }
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: consent }));
  return consent;
}

export const hasAnalyticsConsent = () => readConsent()?.choice === 'accepted';

export function onConsentChange(listener: (consent: Consent | null) => void) {
  const local = () => listener(readConsent());
  const remote = (event: StorageEvent) => event.key === CONSENT_STORAGE_KEY && listener(readConsent());
  window.addEventListener(CHANGED, local);
  window.addEventListener('storage', remote);
  return () => {
    window.removeEventListener(CHANGED, local);
    window.removeEventListener('storage', remote);
  };
}

export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN));
}

export function onConsentSettingsOpen(listener: () => void) {
  window.addEventListener(OPEN, listener);
  return () => window.removeEventListener(OPEN, listener);
}
