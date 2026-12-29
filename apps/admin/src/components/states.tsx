import { isApiError, isUuid } from '@mdt/api';
import { Button, StateView } from '@mdt/ui';
import { PageHeader, useOnline, useTitle as useSharedTitle } from '@mdt/ui/app';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { errorMessage } from '../lib/errors';
import { NoAccess } from '../permissions/gate';

export { ErrorBoundary, FullPageLoader, PageSkeleton, useOnline } from '@mdt/ui/app';

export const useTitle = (title: string) => useSharedTitle(title, 'MyDigitalToma Admin');

export function Page({ title, description, actions, children }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  useTitle(title);
  return (
    <>
      <PageHeader title={title} description={description} actions={actions} className="mb-5" />
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </>
  );
}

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

export function ErrorState({ error, onRetry, retrying, compact, forbidden }: { error: unknown; onRetry?: () => void; retrying?: boolean; compact?: boolean; forbidden?: ReactNode }) {
  const online = useOnline();
  if (!online) return <StateView kind="offline" onRetry={onRetry} retrying={retrying} compact={compact} />;
  if (isApiError(error)) {
    if (error.status === 403 && error.code !== 'CSRF_FAILED') return <>{forbidden ?? <NoAccess compact={compact} />}</>;
    if (error.status === 404) return <StateView kind="notFound" compact={compact} description={errorMessage(error)} />;
    if (error.code === 'NOT_CONFIGURED') return <StateView kind="error" title="Not configured" description={errorMessage(error)} onRetry={onRetry} retrying={retrying} compact={compact} />;
  }
  return <StateView kind="error" description={errorMessage(error)} onRetry={onRetry} retrying={retrying} compact={compact} />;
}

export interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  isFetching: boolean;
  refetch: () => unknown;
}

export function QueryState<T>({ query, skeleton, children, compact, forbidden }: { query: QueryLike<T>; skeleton: ReactNode; children: (data: T) => ReactNode; compact?: boolean; forbidden?: ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} compact={compact} forbidden={forbidden} />;
  return <>{skeleton}</>;
}

export function ValidId({ children }: { children: ReactNode }) {
  const { id } = useParams();
  return isUuid(id) ? <>{children}</> : <NotFound />;
}
