import { isApiError, type ApiError } from '@mdt/api';

export const normaliseBrand = (text: string) => text.replace(/MyDigitalTome/g, 'MyDigitalToma');

/** Customer-facing wording for any failure. */
export function errorMessage(error: unknown): string {
  if (!isApiError(error)) return 'Something went wrong. Please try again.';
  switch (error.code) {
    case 'NOT_CONFIGURED':
      return 'This feature is temporarily unavailable.';
    case 'RATE_LIMITED':
      return 'Too many requests. Please wait a minute and try again.';
    case 'ACCOUNT_LOCKED':
      return 'Signing in is paused after several failed attempts. Please wait a while or reset your password.';
    case 'NETWORK_ERROR':
      return typeof navigator !== 'undefined' && !navigator.onLine ? 'You are offline. Check your connection and try again.' : 'We could not reach MyDigitalToma. Check your connection and try again.';
    case 'TIMEOUT':
      return 'This is taking longer than expected. Please try again.';
    case 'INVALID_RESPONSE':
      return 'We received an unexpected response. Please try again.';
    case 'CSRF_FAILED':
      return 'Your browser blocked a security check. Reload the page and try again.';
    case 'VALIDATION_ERROR':
      return error.issues.map(normaliseBrand).join('. ');
  }
  if (error.status >= 500 || error.status === 0) return 'Something went wrong on our side. Please try again.';
  return normaliseBrand(error.message || 'Something went wrong. Please try again.');
}

export const isCooldown = (error: unknown): error is ApiError => isApiError(error) && error.status === 429;
