import { hasAnalyticsConsent, onConsentChange } from './consent';

/**
 * Provider-neutral analytics. Nothing is sent unless a provider is registered
 * and the visitor has accepted optional cookies. Only fixed event names and
 * short page or placement identifiers are carried.
 */
export type AnalyticsEvent =
  | { name: 'page_view'; path: string }
  | { name: 'signup_click'; placement: string }
  | { name: 'demo_interaction'; demo: string };

export interface AnalyticsProvider {
  track: (event: AnalyticsEvent) => void;
  stop?: () => void;
}

let provider: AnalyticsProvider | null = null;
let unsubscribe: (() => void) | undefined;

export function registerAnalyticsProvider(next: AnalyticsProvider) {
  provider = next;
  unsubscribe?.();
  unsubscribe = onConsentChange((consent) => {
    if (consent?.choice !== 'accepted') provider?.stop?.();
  });
  return () => {
    if (provider !== next) return;
    provider.stop?.();
    provider = null;
    unsubscribe?.();
    unsubscribe = undefined;
  };
}

export function track(event: AnalyticsEvent): boolean {
  if (!provider || !hasAnalyticsConsent()) return false;
  const safe: AnalyticsEvent = event.name === 'page_view' ? { name: 'page_view', path: event.path.split(/[?#]/)[0] || '/' } : event;
  try {
    provider.track(safe);
    return true;
  } catch {
    return false;
  }
}
