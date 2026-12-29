import type { Api } from '@mdt/api';
import { UIProvider } from '@mdt/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiProvider } from './api/context';
import { ErrorBoundary } from './components/states';
import { SessionProvider } from './session/session-provider';

export function Providers({ api, queryClient, children }: { api: Api; queryClient: QueryClient; children: ReactNode }) {
  return (
    <UIProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ApiProvider api={api}>
            <SessionProvider>{children}</SessionProvider>
          </ApiProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </UIProvider>
  );
}
