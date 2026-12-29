import { isApiError } from '@mdt/api';
import { QueryClient } from '@tanstack/react-query';

function shouldRetry(count: number, error: unknown) {
  if (!isApiError(error) || error.code === 'ACCOUNT_LOCKED' || error.code === 'NOT_CONFIGURED') return false;
  return error.retryable && count < 2;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: shouldRetry,
        retryDelay: (attempt, error) => (isApiError(error) && error.retryAfterMs ? Math.min(error.retryAfterMs, 30_000) : Math.min(1000 * 2 ** attempt, 10_000)),
      },
      mutations: { retry: false },
    },
  });
}
