import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerAnalyticsProvider, track } from './analytics';
import { CONSENT_STORAGE_KEY, hasAnalyticsConsent, onConsentSettingsOpen, openConsentSettings, readConsent, saveConsent } from './consent';

let unregister: (() => void) | undefined;
afterEach(() => unregister?.());

describe('consent', () => {
  it('persists a choice and ignores invalid data', () => {
    expect(readConsent()).toBeNull();
    saveConsent('rejected');
    expect(readConsent()?.choice).toBe('rejected');
    expect(hasAnalyticsConsent()).toBe(false);
    localStorage.setItem(CONSENT_STORAGE_KEY, '{bad');
    expect(readConsent()).toBeNull();
  });

  it('reopens settings on request', () => {
    const open = vi.fn();
    const off = onConsentSettingsOpen(open);
    openConsentSettings();
    off();
    expect(open).toHaveBeenCalledOnce();
  });
});

describe('analytics', () => {
  const event = { name: 'page_view', path: '/pricing?ref=ABC123' } as const;

  it('does nothing without consent or a provider', () => {
    expect(track(event)).toBe(false);
    const provider = { track: vi.fn() };
    unregister = registerAnalyticsProvider(provider);
    expect(track(event)).toBe(false);
    saveConsent('rejected');
    expect(track(event)).toBe(false);
    expect(provider.track).not.toHaveBeenCalled();
  });

  it('forwards events without query strings once accepted', () => {
    const provider = { track: vi.fn(), stop: vi.fn() };
    unregister = registerAnalyticsProvider(provider);
    saveConsent('accepted');
    expect(track(event)).toBe(true);
    expect(provider.track).toHaveBeenCalledWith({ name: 'page_view', path: '/pricing' });
    saveConsent('rejected');
    expect(provider.stop).toHaveBeenCalledOnce();
  });
});
