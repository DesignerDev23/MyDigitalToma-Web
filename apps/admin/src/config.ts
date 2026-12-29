const env = import.meta.env;
const trim = (value: string) => value.replace(/\/+$/, '');

export const config = {
  apiUrl: trim(env.VITE_API_URL || '/api/v1'),
  healthUrl: trim(env.VITE_HEALTH_URL ?? ''),
  appUrl: trim(env.VITE_APP_URL || 'https://app.mydigitaltoma.com'),
  mocks: env.DEV && env.VITE_API_MOCKS === 'true',
};
