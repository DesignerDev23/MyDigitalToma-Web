import { site } from './config';

export const REF_STORAGE_KEY = 'mdt-ref';

/** Referral codes are 6 to 16 letters or digits. Anything else is ignored. */
export function normaliseRef(value: string | null | undefined): string | null {
  const code = value?.trim();
  return code && /^[A-Za-z0-9]{6,16}$/.test(code) ? code : null;
}

export function loginUrl(appUrl = site.appUrl) {
  return `${appUrl}/login`;
}

export function signupUrl(src: string, ref?: string | null, appUrl = site.appUrl) {
  const params = new URLSearchParams({ src });
  const code = normaliseRef(ref);
  if (code) params.set('ref', code);
  return `${appUrl}/signup?${params.toString()}`;
}

export function planSignupSrc(planCode: string, placement = 'pricing') {
  return `${placement}-${planCode.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}`;
}

/** Remembers a `?ref=` code for this session and returns the current one. */
export function captureRef(search: string, storage?: Pick<Storage, 'getItem' | 'setItem'>): string | null {
  const incoming = normaliseRef(new URLSearchParams(search).get('ref'));
  try {
    const store = storage ?? window.sessionStorage;
    if (incoming) {
      store.setItem(REF_STORAGE_KEY, incoming);
      return incoming;
    }
    return normaliseRef(store.getItem(REF_STORAGE_KEY));
  } catch {
    return incoming;
  }
}
