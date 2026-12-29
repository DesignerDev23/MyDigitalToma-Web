import { isApiError, isUuid } from '@mdt/api';
import { Button, cn, Logo, Skeleton, SkeletonBlock, Spinner, StateView } from '@mdt/ui';
import { Component, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { errorMessage } from '../lib/errors';
import { reportError } from '../lib/monitoring';

function subscribeOnline(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · MyDigitalToma`;
  }, [title]);
}

export function FullPageLoader({ label = 'Opening your workspace' }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-canvas">
      <div className="flex flex-col items-center gap-6">
        <Logo variant="symbol" className="size-12" />
        <Spinner size={20} className="text-accent-text" />
        <p className="text-label text-fg-muted">{label}</p>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <SkeletonBlock label="Loading page" className="flex flex-col gap-6">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="w-80 max-w-full" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32 rounded-lg md:col-span-2" />
        <Skeleton className="h-32 rounded-lg" />
      </div>
      <Skeleton className="h-72 rounded-lg" />
    </SkeletonBlock>
  );
}

export function PageHeader({ eyebrow, title, description, actions, className }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-title">{title}</h1>
        {description && <p className="mt-2 text-fg-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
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

export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    reportError(error);
  }

  override componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return <StateView kind="error" title="This screen stopped working" description="Try again. If it keeps happening, reload the page." onRetry={() => window.location.reload()} />;
  }
}
