import { isApiError, type ApiError } from '@mdt/api';

const brand = (text: string) => text.replace(/MyDigitalTome/g, 'MyDigitalToma');

/** Staff-facing wording for any failure. */
export function errorMessage(error: unknown): string {
  if (!isApiError(error)) return 'Something went wrong. Please try again.';
  switch (error.code) {
    case 'NOT_CONFIGURED':
      return brand(error.message || 'This integration is not configured.');
    case 'RATE_LIMITED':
      return 'Too many attempts. Please wait a while and try again.';
    case 'ACCOUNT_LOCKED':
      return 'This account is locked after several failed attempts. Wait a while or ask a super admin to unlock it.';
    case 'NETWORK_ERROR':
      return typeof navigator !== 'undefined' && !navigator.onLine ? 'You are offline. Check your connection and try again.' : 'We could not reach the platform. Check your connection and try again.';
    case 'TIMEOUT':
      return 'This is taking longer than expected. Check whether it finished before trying again.';
    case 'INVALID_RESPONSE':
      return `We received an unexpected response. ${error.message}`;
    case 'CSRF_FAILED':
      return 'Your browser blocked a security check. Reload the page and try again.';
    case 'VALIDATION_ERROR':
      return error.issues.map(brand).join('. ');
  }
  if (error.status >= 500 || error.status === 0) return 'Something went wrong on the server. Please try again.';
  return brand(error.message || 'Something went wrong. Please try again.');
}

export const isCooldown = (error: unknown): error is ApiError => isApiError(error) && error.status === 429;
export const isStatus = (error: unknown, status: number): error is ApiError => isApiError(error) && error.status === status;
