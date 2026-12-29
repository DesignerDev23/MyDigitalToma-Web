import { Component, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Logo } from '../components/brand';
import { Skeleton, SkeletonBlock, StateView } from '../components/feedback';
import { Spinner } from '../components/icon';
import { cn } from '../lib/cn';

function subscribeOnline(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

export function useTitle(title: string, product = 'MyDigitalToma') {
  useEffect(() => {
    document.title = `${title} · ${product}`;
  }, [title, product]);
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

export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string; onError?: (error: unknown) => void }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    this.props.onError?.(error);
  }

  override componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return <StateView kind="error" title="This screen stopped working" description="Try again. If it keeps happening, reload the page." onRetry={() => window.location.reload()} />;
  }
}
