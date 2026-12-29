'use client';

import { AnimatePresence, motion } from 'motion/react';
import {
  CircleAlert,
  CircleCheck,
  Info,
  Lock,
  Pause,
  RotateCcw,
  SearchX,
  ShieldOff,
  TriangleAlert,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Toast as RToast } from 'radix-ui';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { riseIn } from '../motion/presets';
import { Button, IconButton } from './button';
import { Icon, IconTile, Spinner } from './icon';

export type Tone = 'info' | 'success' | 'warning' | 'error' | 'loading' | 'neutral';

const toneStyles: Record<Tone, { surface: string; text: string; icon: LucideIcon }> = {
  info: { surface: 'bg-info-surface border-info/25', text: 'text-info', icon: Info },
  success: { surface: 'bg-positive-surface border-positive/25', text: 'text-positive', icon: CircleCheck },
  warning: { surface: 'bg-warning-surface border-warning/30', text: 'text-warning', icon: TriangleAlert },
  error: { surface: 'bg-negative-surface border-negative/30', text: 'text-negative', icon: CircleAlert },
  loading: { surface: 'bg-info-surface border-info/25', text: 'text-info', icon: Info },
  neutral: { surface: 'bg-pending-surface border-border', text: 'text-pending', icon: Info },
};

export function Banner({
  tone = 'info',
  title,
  children,
  action,
  onDismiss,
  icon,
  className,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  icon?: LucideIcon;
  className?: string;
}) {
  const style = toneStyles[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border px-4 py-3', style.surface, className)}>
      <span className={style.text}>{tone === 'loading' ? <Spinner /> : <Icon icon={icon ?? style.icon} />}</span>
      <div className="min-w-48 flex-1 text-body text-fg-body">
        {title && <p className="font-semibold text-fg">{title}</p>}
        {children}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
      {onDismiss && <IconButton icon={X} label="Dismiss" size="sm" onClick={onDismiss} />}
    </div>
  );
}

export interface ToastInput {
  title: string;
  description?: string;
  tone?: Exclude<Tone, 'neutral'>;
  action?: { label: string; onClick: () => void };
  duration?: number;
}

const ToastContext = createContext<((toast: ToastInput) => () => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Array<ToastInput & { id: number; open: boolean }>>([]);
  const setOpen = useCallback((id: number, open: boolean) => {
    setToasts((all) => all.map((t) => (t.id === id ? { ...t, open } : t)));
    if (!open) window.setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 400);
  }, []);
  const push = useCallback(
    (toast: ToastInput) => {
      const id = Date.now() + Math.random();
      setToasts((all) => [...all.slice(-3), { ...toast, id, open: true }]);
      return () => setOpen(id, false);
    },
    [setOpen],
  );

  return (
    <ToastContext.Provider value={push}>
      <RToast.Provider swipeDirection="right" duration={5000}>
        {children}
        {toasts.map((t) => {
          const tone = t.tone ?? 'success';
          const style = toneStyles[tone];
          return (
            <RToast.Root
              key={t.id}
              open={t.open}
              onOpenChange={(o) => setOpen(t.id, o)}
              duration={t.duration ?? (tone === 'loading' ? Infinity : tone === 'error' ? 8000 : 5000)}
              type={tone === 'error' ? 'foreground' : 'background'}
              className="toast-item depth-raised flex items-start gap-3 rounded-lg p-4"
            >
              <span className={cn('mt-0.5', style.text)}>{tone === 'loading' ? <Spinner /> : <Icon icon={style.icon} />}</span>
              <div className="min-w-0 flex-1">
                <RToast.Title className="font-semibold text-fg">{t.title}</RToast.Title>
                {t.description && <RToast.Description className="mt-0.5 text-label text-fg-soft">{t.description}</RToast.Description>}
                {t.action && (
                  <RToast.Action altText={t.action.label} asChild>
                    <Button variant="link" size="sm" onClick={t.action.onClick}>
                      {t.action.label}
                    </Button>
                  </RToast.Action>
                )}
              </div>
              <RToast.Close asChild>
                <IconButton icon={X} label="Close notification" size="sm" className="-m-2" />
              </RToast.Close>
            </RToast.Root>
          );
        })}
        <RToast.Viewport className="fixed right-0 bottom-0 z-toast m-0 flex w-full max-w-sm list-none flex-col gap-2 p-4 outline-none max-md:bottom-16" />
      </RToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const push = useContext(ToastContext);
  if (!push) throw new Error('useToast must be used inside ToastProvider');
  return useMemo(
    () => ({
      show: push,
      success: (title: string, description?: string) => push({ title, description, tone: 'success' }),
      error: (title: string, description?: string) => push({ title, description, tone: 'error' }),
      info: (title: string, description?: string) => push({ title, description, tone: 'info' }),
    }),
    [push],
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('skeleton block h-4 w-full', className)} />;
}

export function SkeletonBlock({ label = 'Loading', children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function StatSkeleton() {
  return (
    <div className="depth-card p-surface flex flex-col gap-4 rounded-lg">
      <Skeleton className="w-1/2" />
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-10" />
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="divide-y">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="py-row flex items-center gap-4">
          <Skeleton className="size-10 shrink-0 rounded-md" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className={i % 2 ? 'w-3/5' : 'w-4/5'} />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

export function ChartSkeleton() {
  return (
    <div className="flex h-56 items-end gap-2 px-2" aria-hidden="true">
      {[40, 65, 50, 80, 55, 70, 45, 90, 60, 75].map((h, i) => (
        <span key={i} className="skeleton flex-1" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

export type StateKind = 'empty' | 'error' | 'forbidden' | 'locked' | 'paused' | 'offline' | 'notFound';

const stateMeta: Record<StateKind, { title: string; body: string; icon?: LucideIcon; tone: 'neutral' | 'negative' | 'warning' }> = {
  empty: { title: 'Nothing here yet', body: 'When there is something to show, it will appear here.', tone: 'neutral' },
  error: { title: 'This did not load', body: 'Something went wrong on our side. Please try again.', icon: CircleAlert, tone: 'negative' },
  forbidden: { title: 'You do not have access', body: 'Ask a workspace owner or admin if you need this.', icon: ShieldOff, tone: 'neutral' },
  locked: { title: 'Not in your plan', body: 'Upgrade your plan or add a pack to use this.', icon: Lock, tone: 'neutral' },
  paused: { title: 'Monitoring is paused', body: 'Your records stay readable. Renew your plan to start searching again.', icon: Pause, tone: 'warning' },
  offline: { title: 'You are offline', body: 'Check your connection. We will pick up again when you are back.', icon: WifiOff, tone: 'warning' },
  notFound: { title: 'We could not find that', body: 'It may have been removed, or the link is wrong.', icon: SearchX, tone: 'neutral' },
};

/** An open record with a signal waiting to arrive. */
export function EmptyIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 112" aria-hidden="true" className={cn('h-28 w-40', className)}>
      <ellipse cx="80" cy="100" rx="56" ry="6" fill="var(--tint)" />
      <path d="M22 34c20-8 40-8 58 2v60c-18-10-38-10-58-2Z" fill="var(--card)" stroke="var(--border-strong)" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M138 34c-20-8-40-8-58 2v60c18-10 38-10 58-2Z" fill="var(--subtle)" stroke="var(--border-strong)" strokeWidth="1.75" strokeLinejoin="round" />
      <g stroke="var(--chart-3)" strokeWidth="3" strokeLinecap="round">
        <path d="M34 48h32M34 60h24M34 72h30" />
        <path d="M94 48h32M94 60h18" strokeDasharray="2 8" />
      </g>
      <circle cx="80" cy="20" r="14" fill="none" stroke="var(--signal)" strokeOpacity=".4" strokeWidth="1.75" className="ambient-ripple" />
      <circle cx="80" cy="20" r="7" fill="var(--signal)" />
    </svg>
  );
}

export function StateView({
  kind,
  title,
  description,
  action,
  onRetry,
  retrying,
  icon,
  details,
  compact,
  className,
}: {
  kind: StateKind;
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  icon?: LucideIcon;
  details?: string;
  compact?: boolean;
  className?: string;
}) {
  const meta = stateMeta[kind];
  const glyph = icon ?? meta.icon;
  return (
    <motion.div
      variants={riseIn}
      initial="hidden"
      animate="visible"
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn('mx-auto flex max-w-md flex-col items-center gap-3 text-center', compact ? 'py-8' : 'py-16', className)}
    >
      {!compact && kind === 'empty' && !icon ? <EmptyIllustration /> : <IconTile icon={glyph ?? meta.icon ?? Info} size="lg" tone={meta.tone} active={meta.tone === 'neutral'} />}
      <h3 className="text-card-title">{title ?? meta.title}</h3>
      <p className="text-body text-fg-soft">{description ?? meta.body}</p>
      {(action || onRetry) && (
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          {onRetry && (
            <Button icon={RotateCcw} onClick={onRetry} loading={retrying} loadingLabel="Trying again">
              Try again
            </Button>
          )}
          {action}
        </div>
      )}
      {details && (
        <details className="w-full text-left text-label text-fg-muted">
          <summary className="min-h-8 cursor-pointer py-1 text-center">Details</summary>
          <p className="rounded-sm bg-subtle p-3 font-mono break-words">{details}</p>
        </details>
      )}
    </motion.div>
  );
}

export const EmptyState = (props: Omit<Parameters<typeof StateView>[0], 'kind'>) => <StateView kind="empty" {...props} />;

/** Staged progress for long, indeterminate work. Never shows a fake percentage. */
export function StagedProgress({ stages, current }: { stages: string[]; current: number }) {
  return (
    <div role="status" className="flex flex-col gap-3">
      <div className="indeterminate h-1.5 rounded-full" aria-hidden="true" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={current} variants={riseIn} initial="hidden" animate="visible" exit="exit" className="text-body text-fg-soft">
          {stages[Math.min(current, stages.length - 1)]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
