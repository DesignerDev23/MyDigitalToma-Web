import { isApiError, isUuid } from '@mdt/api';
import { Button, StateView } from '@mdt/ui';
import { ErrorBoundary as SharedBoundary, useOnline, useTitle } from '@mdt/ui/app';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { errorMessage } from '../lib/errors';
import { reportError } from '../lib/monitoring';

export { FullPageLoader, PageHeader, PageSkeleton, useOnline, useTitle } from '@mdt/ui/app';

export function NotFound() {
  useTitle('Page not found');
  return (
    <StateView
      kind="notFound"
      title="We could not find that page"
      action={
        <Button asChild variant="secondary">
          <Link to="/">Go to dashboard</Link>
        </Button>
      }
    />
  );
}

/** Maps an API failure to the matching screen state. */
export function ErrorState({ error, onRetry, retrying, compact }: { error: unknown; onRetry?: () => void; retrying?: boolean; compact?: boolean }) {
  const online = useOnline();
  if (!online) return <StateView kind="offline" onRetry={onRetry} retrying={retrying} compact={compact} />;
  if (isApiError(error)) {
    if (error.status === 403 && error.code === 'FORBIDDEN') return <StateView kind="forbidden" compact={compact} />;
    if (error.status === 404) return <StateView kind="notFound" compact={compact} />;
    if (error.code === 'QUOTA_EXCEEDED' || error.code === 'PAYMENT_REQUIRED') {
      return (
        <StateView
          kind={error.code === 'PAYMENT_REQUIRED' ? 'paused' : 'locked'}
          description={errorMessage(error)}
          compact={compact}
          action={
            <Button asChild>
              <Link to="/billing">View billing</Link>
            </Button>
          }
        />
      );
    }
    if (error.code === 'NOT_CONFIGURED') return <StateView kind="error" title="Temporarily unavailable" description={errorMessage(error)} onRetry={onRetry} retrying={retrying} compact={compact} />;
  }
  return <StateView kind="error" description={errorMessage(error)} onRetry={onRetry} retrying={retrying} compact={compact} />;
}

interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  isPending: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

export function QueryState<T>({ query, skeleton, children, compact }: { query: QueryLike<T>; skeleton: ReactNode; children: (data: T) => ReactNode; compact?: boolean }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} compact={compact} />;
  return <>{skeleton}</>;
}

/** Shows not found for malformed ids before any request is made. */
export function ValidId({ children }: { children: ReactNode }) {
  const { id } = useParams();
  return isUuid(id) ? <>{children}</> : <NotFound />;
}

export function ErrorBoundary({ children, resetKey }: { children: ReactNode; resetKey?: string }) {
  return (
    <SharedBoundary resetKey={resetKey} onError={reportError}>
      {children}
    </SharedBoundary>
  );
}
