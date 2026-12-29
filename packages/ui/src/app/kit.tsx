import { ArrowLeft, ArrowRight, ExternalLink, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { encode } from 'uqr';
import { Button } from '../components/button';
import { Card } from '../components/data';
import { ListSkeleton, Skeleton, SkeletonBlock, StagedProgress, useToast } from '../components/feedback';
import { Field, isValidPassword, PasswordChecklist, PasswordInput, type InputProps } from '../components/form';
import { Icon } from '../components/icon';
import { ConfirmDialog } from '../components/overlay';
import { safeUrl } from '../components/product';
import { Select, type Option } from '../components/selection';
import { cn } from '../lib/cn';

export function Panel({ title, description, action, icon, children, className, id }: { title: string; description?: ReactNode; action?: ReactNode; icon?: LucideIcon; children: ReactNode; className?: string; id?: string }) {
  return (
    <Card as="section" className={cn('min-w-0', className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="flex items-center gap-2 text-card-title">
            {icon && <Icon icon={icon} size={18} className="text-accent-text" />}
            {title}
          </h2>
          {description && <p className="mt-0.5 text-label text-fg-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

export function TextLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={cn('inline-flex min-h-8 items-center gap-1 rounded-sm text-label font-medium text-accent-text hover:underline', className)}>
      {children}
      <Icon icon={ArrowRight} size={14} />
    </Link>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="mb-4 inline-flex min-h-9 items-center gap-1.5 rounded-sm text-label font-medium text-fg-soft hover:text-fg">
      <Icon icon={ArrowLeft} size={16} />
      {children}
    </Link>
  );
}

export function ExternalLinkTo({ href, children, className }: { href: string | null | undefined; children: ReactNode; className?: string }) {
  const url = safeUrl(href);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={cn('inline-flex min-h-9 items-center gap-1.5 rounded-sm font-medium text-accent-text hover:underline', className)}>
      {children}
      <Icon icon={ExternalLink} size={14} />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Keeps raw technical text behind a disclosure. */
export function Details({ text, summary = 'Details' }: { text: string | null | undefined; summary?: string }) {
  if (!text) return null;
  return (
    <details className="text-label text-fg-muted">
      <summary className="min-h-8 cursor-pointer py-1.5 font-medium">{summary}</summary>
      <p className="rounded-sm bg-subtle p-3 break-words whitespace-pre-wrap">{text}</p>
    </details>
  );
}

export function ListLoading({ rows = 5, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <SkeletonBlock label={label} className="depth-card px-surface rounded-lg py-2">
      <ListSkeleton rows={rows} />
    </SkeletonBlock>
  );
}

export function CardsLoading({ count = 4, className = 'h-44' }: { count?: number; className?: string }) {
  return (
    <SkeletonBlock label="Loading" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={cn('rounded-lg', className)} />
      ))}
    </SkeletonBlock>
  );
}

export function ChartLoading({ className }: { className?: string }) {
  return (
    <SkeletonBlock label="Loading chart" className={cn('depth-card p-surface flex flex-col gap-4 rounded-lg', className)}>
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-56 rounded-md" />
    </SkeletonBlock>
  );
}

/** A select whose first option clears the filter. */
export function FilterSelect({ label, all, value, onChange, options, className }: { label: string; all: string; value: string | undefined; onChange: (value: string | undefined) => void; options: Option[]; className?: string }) {
  const list = value && !options.some((o) => o.value === value) ? [...options, { value, label: value }] : options;
  return <Select label={label} className={className} value={value ?? '__all'} onValueChange={(v) => onChange(v === '__all' ? undefined : v)} options={[{ value: '__all', label: all }, ...list]} />;
}

/** Advances through descriptive stages while a long request runs. */
export function Waiting({ stages, every = 6000 }: { stages: string[]; every?: number }) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStage((s) => Math.min(s + 1, stages.length - 1)), every);
    return () => window.clearInterval(timer);
  }, [every, stages.length]);
  return <StagedProgress stages={stages} current={stage} />;
}

export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function useCopy() {
  const toast = useToast();
  return useCallback(
    async (text: string, what = 'Copied') => {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(what);
      } catch {
        toast.error('Could not copy', 'Select the text and copy it yourself.');
      }
    },
    [toast],
  );
}

export function saveBlob(blob: Blob, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

/** Calls `onVisible` when the returned element scrolls into view. */
export function useInView<T extends Element>(onVisible: () => void, enabled: boolean) {
  const [node, setNode] = useState<T | null>(null);
  const callback = useRef(onVisible);
  callback.current = onVisible;
  useEffect(() => {
    if (!node || !enabled || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && callback.current(), { rootMargin: '400px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, enabled]);
  return setNode;
}

interface ConfirmState<T> {
  target: T | null;
  ask: (target: T) => void;
  close: () => void;
}

export function useConfirm<T>(): ConfirmState<T> {
  const [target, setTarget] = useState<T | null>(null);
  return { target, ask: setTarget, close: () => setTarget(null) };
}

export function Confirm<T>({ state, title, description, confirmLabel = 'Delete', onConfirm, pending, error, destructive = true }: { state: ConfirmState<T>; title: (t: T) => string; description: (t: T) => ReactNode; confirmLabel?: string; onConfirm: (t: T) => Promise<unknown>; pending?: boolean; error?: string; destructive?: boolean }) {
  const t = state.target;
  return (
    <ConfirmDialog
      open={t !== null}
      onOpenChange={(open) => !open && !pending && state.close()}
      title={t !== null ? title(t) : ''}
      description={t !== null ? description(t) : ''}
      confirmLabel={confirmLabel}
      destructive={destructive}
      loading={pending}
      error={error}
      onConfirm={async () => {
        if (t === null) return;
        if ((await onConfirm(t)) !== undefined) state.close();
      }}
    />
  );
}

export function Fact({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="flex items-center gap-2 text-label text-fg-muted">{label}</dt>
      <dd className="mt-1 font-medium break-words text-fg">{children}</dd>
    </div>
  );
}

/** Dark modules on white in both themes so authenticator apps can scan it. */
export function QrCode({ value }: { value: string }) {
  const qr = useMemo(() => {
    const { data } = encode(value, { border: 4, ecc: 'M' });
    let path = '';
    data.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) path += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { size: data.length, path };
  }, [value]);
  return (
    <div data-theme="light" className="w-fit shrink-0 overflow-hidden rounded-md border bg-card">
      <svg role="img" aria-label="QR code for your authenticator app" viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" className="block size-52">
        <rect width={qr.size} height={qr.size} className="fill-card" />
        <path d={qr.path} className="fill-fg" />
      </svg>
    </div>
  );
}

export function useCooldown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  const start = useCallback((ms: number) => {
    const t = Date.now();
    setNow(t);
    setUntil(t + ms);
  }, []);
  return { remaining: Math.max(0, Math.ceil((until - now) / 1000)), start };
}

export function SubmitButton({ children, label, pending, wait }: { children: ReactNode; label?: string; pending: boolean; wait: number }) {
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending} loadingLabel={label} disabled={wait > 0}>
      {wait > 0 ? `Try again in ${wait}s` : children}
    </Button>
  );
}

export function NewPasswordField({ value, error, showErrors, label = 'Password', ...input }: { value: string; error?: string; showErrors?: boolean; label?: string } & Omit<InputProps, 'value'>) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <Field label={label} error={error}>
        <PasswordInput autoComplete="new-password" aria-describedby={id} {...input} />
      </Field>
      <PasswordChecklist id={id} value={value} showErrors={showErrors && !isValidPassword(value)} />
    </div>
  );
}

export const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/');
