const env = import.meta.env;
const trim = (value: string) => value.replace(/\/+$/, '');

export const config = {
  apiUrl: trim(env.VITE_API_URL || '/api/v1'),
  healthUrl: trim(env.VITE_HEALTH_URL ?? ''),
  websiteUrl: trim(env.VITE_WEBSITE_URL || 'https://mydigitaltoma.com'),
  appUrl: trim(env.VITE_APP_URL || (typeof window === 'undefined' ? 'https://app.mydigitaltoma.com' : window.location.origin)),
  supportEmail: env.VITE_SUPPORT_EMAIL || 'support@mydigitaltoma.com',
  mocks: env.DEV && env.VITE_API_MOCKS === 'true',
};

export const websiteLink = (path = '/') => `${config.websiteUrl}${path}`;
