'use client';

import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, ArrowUpRight, Check, Minus, TrendingDown, TrendingUp, X, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { formatNumber } from '../lib/format';
import { CountUp } from '../motion/effects';
import { duration, ease } from '../motion/presets';
import { ListSkeleton, Skeleton, SkeletonBlock, StateView } from './feedback';
import { ErrorText, Icon, IconTile, icons, Spinner } from './icon';

export function Card({ children, className, depth = 'card', as: Tag = 'div' }: { children: ReactNode; className?: string; depth?: 'card' | 'raised' | 'glass'; as?: 'div' | 'section' | 'article' | 'aside' }) {
  const depths = { card: 'depth-card', raised: 'depth-raised', glass: 'depth-glass' };
  return <Tag className={cn(depths[depth], 'p-surface rounded-lg', className)}>{children}</Tag>;
}

export function CardHeader({ title, description, action, icon }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && <IconTile icon={icon} size="sm" />}
        <div className="min-w-0">
          <h3 className="text-card-title">{title}</h3>
          {description && <p className="mt-0.5 text-label text-fg-muted">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export type StatusTone = 'positive' | 'negative' | 'fair' | 'pending' | 'info' | 'warning' | 'signal';
const statusTones: Record<StatusTone, string> = {
  positive: 'bg-positive-surface text-positive',
  negative: 'bg-negative-surface text-negative',
  fair: 'bg-fair-surface text-fair',
  pending: 'bg-pending-surface text-pending',
  info: 'bg-info-surface text-info',
  warning: 'bg-warning-surface text-warning',
  signal: 'bg-signal-surface text-fg',
};

export function Badge({ tone = 'pending', icon, children, className }: { tone?: StatusTone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-label leading-none font-medium whitespace-nowrap', statusTones[tone], className)}>
      {tone === 'signal' && !icon && <span className="signal-dot" data-live="true" aria-hidden="true" />}
      {icon && <Icon icon={icon} size={14} />}
      {children}
    </span>
  );
}

export function SampleBadge({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border border-dashed border-border-strong px-2 py-0.5 text-label leading-4 text-fg-muted', className)}>
      Sample
    </span>
  );
}

export type Sentiment = 'positive' | 'negative' | 'neutral' | 'mixed' | 'fair' | 'pending';
const sentiments: Record<Sentiment, { label: string; tone: StatusTone; icon: LucideIcon }> = {
  positive: { label: 'Positive', tone: 'positive', icon: icons.positive },
  negative: { label: 'Negative', tone: 'negative', icon: icons.negative },
  neutral: { label: 'Neutral', tone: 'fair', icon: icons.fair },
  mixed: { label: 'Mixed', tone: 'fair', icon: icons.mixed },
  fair: { label: 'Fair', tone: 'fair', icon: icons.fair },
  pending: { label: 'Pending', tone: 'pending', icon: icons.pending },
};

export function toSentiment(value: string | null | undefined, grouped = false): Sentiment {
  if (!value || value === 'unanalysed') return 'pending';
  if (grouped && (value === 'neutral' || value === 'mixed')) return 'fair';
  return value in sentiments ? (value as Sentiment) : 'pending';
}

export function SentimentChip({ sentiment, grouped, className }: { sentiment: string | null | undefined; grouped?: boolean; className?: string }) {
  const meta = sentiments[toSentiment(sentiment, grouped)];
  return (
    <Badge tone={meta.tone} icon={meta.icon} className={className}>
      {meta.label}
    </Badge>
  );
}

export function Sparkline({ data, className, tone = 'var(--chart-1)' }: { data: number[]; className?: string; tone?: string }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const points = data.map((v, i) => [(i / (data.length - 1)) * 100, 28 - ((v - min) / (max - min || 1)) * 24] as const);
  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  const last = points[points.length - 1]!;
  return (
    <div aria-hidden="true" className={cn('relative h-10 w-full', className)}>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="size-full overflow-visible">
        <path d={`${line} L100 32 L0 32Z`} fill={tone} fillOpacity="0.1" />
        <motion.path
          d={line}
          fill="none"
          stroke={tone}
          strokeWidth="1.75"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: duration.storyLong, ease: [...ease.out] }}
        />
      </svg>
      <span className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal ring-2 ring-card" style={{ left: `${last[0]}%`, top: `${(last[1] / 32) * 100}%` }} />
    </div>
  );
}

export interface StatCardProps {
  label: string;
  value?: number;
  format?: (n: number) => string;
  icon?: LucideIcon;
  delta?: number | null;
  deltaLabel?: string;
  trend?: number[];
  hint?: ReactNode;
  loading?: boolean;
  error?: string;
  onClick?: () => void;
  emphasis?: boolean;
  className?: string;
}

export function StatCard({ label, value = 0, format, icon, delta, deltaLabel, trend, hint, loading, error, onClick, emphasis, className }: StatCardProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-label font-medium text-fg-soft">{label}</p>
        {icon && <IconTile icon={icon} size="sm" active={emphasis} />}
      </div>
      {loading ? (
        <SkeletonBlock label={`Loading ${label}`} className="flex flex-col gap-3">
          <Skeleton className="h-9 w-1/2" />
          <Skeleton className="h-10" />
        </SkeletonBlock>
      ) : error ? (
        <ErrorText>{error}</ErrorText>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-display text-metric font-semibold tracking-tight text-fg">
              <CountUp value={value} format={format} />
            </p>
            {delta !== undefined && delta !== null && (
              <span className={cn('inline-flex items-center gap-1 text-label font-medium tabular', delta > 0 ? 'text-positive' : delta < 0 ? 'text-negative' : 'text-fg-muted')}>
                <Icon icon={delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus} size={14} />
                {delta > 0 ? '+' : ''}
                {delta}%{deltaLabel && <span className="font-normal text-fg-muted"> {deltaLabel}</span>}
              </span>
            )}
          </div>
          {trend && <Sparkline data={trend} className="mt-auto" />}
          {hint && <p className="text-label text-fg-muted">{hint}</p>}
        </>
      )}
    </>
  );
  return (
    <div
      data-theme={emphasis ? 'dark' : undefined}
      data-surface={emphasis ? 'ink' : undefined}
      className={cn(
        'p-surface relative flex min-w-0 flex-col gap-3 rounded-lg',
        emphasis ? 'brand-gradient shadow-raised' : 'depth-card',
        onClick && 'transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-raised active:translate-y-0 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
        className,
      )}
    >
      {body}
      {onClick && <button type="button" onClick={onClick} aria-label={`Open ${label}`} className="absolute inset-0 rounded-lg focus-visible:outline-none" />}
    </div>
  );
}

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  sortable?: boolean;
  hideBelow?: 'md' | 'lg';
  className?: string;
}

export interface DataTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  sort?: { id: string; direction: 'asc' | 'desc' };
  onSortChange?: (id: string) => void;
  loading?: boolean;
  refreshing?: boolean;
  error?: string;
  onRetry?: () => void;
  empty?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function DataTable<T>({ caption, columns, rows, rowKey, onRowClick, sort, onSortChange, loading, refreshing, error, onRetry, empty, footer, className }: DataTableProps<T>) {
  const hide = (c: Column<T>) => (c.hideBelow === 'md' ? 'hidden md:table-cell' : c.hideBelow === 'lg' ? 'hidden lg:table-cell' : '');
  return (
    <div className={cn('depth-card relative overflow-hidden rounded-lg', className)} aria-busy={loading || refreshing || undefined}>
      {refreshing && <div className="indeterminate absolute inset-x-0 top-0 h-0.5" aria-hidden="true" />}
      {loading ? (
        <SkeletonBlock label={`Loading ${caption}`} className="px-surface py-2">
          <ListSkeleton />
        </SkeletonBlock>
      ) : error ? (
        <StateView kind="error" description={error} onRetry={onRetry} compact />
      ) : rows.length === 0 ? (
        (empty ?? <StateView kind="empty" compact />)
      ) : (
        <div className={cn('overflow-x-auto transition-opacity', refreshing && 'opacity-60')}>
          <table className="w-full border-collapse text-left text-body">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b bg-subtle">
                {columns.map((c) => {
                  const sorted = sort?.id === c.id ? sort.direction : undefined;
                  return (
                    <th
                      key={c.id}
                      scope="col"
                      aria-sort={sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined}
                      className={cn('h-control px-4 text-label font-semibold whitespace-nowrap text-fg-soft first:pl-(--surface-pad) last:pr-(--surface-pad)', c.align === 'right' && 'text-right', hide(c))}
                    >
                      {c.sortable && onSortChange ? (
                        <button type="button" onClick={() => onSortChange(c.id)} className="-mx-2 inline-flex min-h-8 items-center gap-1 rounded-sm px-2 hover:bg-hover">
                          {c.header}
                          {sorted && <Icon icon={sorted === 'asc' ? ArrowUp : ArrowDown} size={14} />}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? (e) => !(e.target as HTMLElement).closest('a,button,input') && onRowClick(row) : undefined}
                  className={cn('transition-colors', onRowClick && 'cursor-pointer hover:bg-subtle focus-within:bg-subtle')}
                >
                  {columns.map((c) => (
                    <td key={c.id} className={cn('py-row px-4 align-middle first:pl-(--surface-pad) last:pr-(--surface-pad)', c.align === 'right' && 'text-right tabular', hide(c), c.className)}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footer && <div className="px-surface border-t py-3">{footer}</div>}
    </div>
  );
}

export interface TimelineItem {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  time?: string;
  dateTime?: string;
  tone?: StatusTone;
  icon?: LucideIcon;
  action?: ReactNode;
}

const dotTones: Record<StatusTone, string> = {
  positive: 'border-positive bg-positive-surface text-positive',
  negative: 'border-negative bg-negative-surface text-negative',
  fair: 'border-fair bg-fair-surface text-fair',
  pending: 'border-border-strong bg-card text-fg-muted',
  info: 'border-info bg-info-surface text-info',
  warning: 'border-warning bg-warning-surface text-warning',
  signal: 'border-signal bg-signal-surface text-fg',
};

export function Timeline({ items, loading, error, onRetry, empty, onItemClick }: { items: TimelineItem[]; loading?: boolean; error?: string; onRetry?: () => void; empty?: ReactNode; onItemClick?: (id: string) => void }) {
  if (loading) return <SkeletonBlock label="Loading timeline"><ListSkeleton rows={3} /></SkeletonBlock>;
  if (error) return <StateView kind="error" description={error} onRetry={onRetry} compact />;
  if (!items.length) return <>{empty ?? <StateView kind="empty" compact />}</>;
  return (
    <ol className="relative">
      {items.map((item, i) => (
        <li key={item.id} className="relative flex gap-4 pb-6 last:pb-0">
          {i < items.length - 1 && <span aria-hidden="true" className="absolute top-8 bottom-0 left-4 w-px bg-border" />}
          <span className={cn('relative grid size-8 shrink-0 place-items-center rounded-full border', dotTones[item.tone ?? 'pending'])}>
            {item.icon ? <Icon icon={item.icon} size={14} /> : <span className="size-2 rounded-full bg-current" />}
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              {onItemClick ? (
                <button type="button" onClick={() => onItemClick(item.id)} className="inline-flex items-center gap-1 rounded-sm text-left font-medium text-fg hover:text-accent-text hover:underline">
                  {item.title}
                  <Icon icon={ArrowUpRight} size={14} />
                </button>
              ) : (
                <p className="font-medium text-fg">{item.title}</p>
              )}
              {item.time && (
                <time dateTime={item.dateTime} className="text-label text-fg-muted tabular">
                  {item.time}
                </time>
              )}
            </div>
            {item.description && <div className="mt-0.5 text-body text-fg-soft">{item.description}</div>}
            {item.action && <div className="mt-2">{item.action}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export interface Step {
  id: string;
  label: string;
  description?: string;
  error?: boolean;
}

export function Stepper({ steps, current, onStepClick, loading, orientation = 'horizontal' }: { steps: Step[]; current: number; onStepClick?: (index: number) => void; loading?: boolean; orientation?: 'horizontal' | 'vertical' }) {
  return (
    <nav aria-label="Progress">
      {orientation === 'horizontal' && (
        <p className="mb-3 text-label text-fg-muted md:hidden">
          Step {Math.min(current + 1, steps.length)} of {steps.length}: <span className="font-semibold text-fg">{steps[Math.min(current, steps.length - 1)]?.label}</span>
        </p>
      )}
      <ol className={cn('flex', orientation === 'vertical' ? 'flex-col gap-1' : 'items-center gap-2')}>
        {steps.map((step, i) => {
          const done = i < current;
          const active = i === current;
          const marker = (
            <span
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-full border text-label font-semibold tabular transition-colors',
                step.error ? 'border-negative bg-negative-surface text-negative' : done ? 'border-accent bg-accent text-on-accent' : active ? 'border-accent bg-tint text-accent-text ring-4 ring-accent/15' : 'border-border-strong bg-card text-fg-muted',
              )}
            >
              {active && loading ? <Spinner size={14} /> : step.error ? <Icon icon={X} size={14} /> : done ? <Icon icon={Check} size={14} /> : i + 1}
            </span>
          );
          const content = (
            <>
              {marker}
              <span className={cn('min-w-0 text-left', orientation === 'horizontal' && 'hidden md:block')}>
                <span className={cn('block truncate text-label font-semibold', active || done ? 'text-fg' : 'text-fg-muted')}>
                  {step.label}
                  <span className="sr-only">{step.error ? ', needs attention' : done ? ', done' : active ? ', current' : ''}</span>
                </span>
                {step.description && orientation === 'vertical' && <span className="block text-label text-fg-muted">{step.description}</span>}
              </span>
            </>
          );
          return (
            <li key={step.id} aria-current={active ? 'step' : undefined} className={cn('flex min-w-0 items-center gap-2', orientation === 'horizontal' && i < steps.length - 1 && 'flex-1')}>
              {onStepClick && done ? (
                <button type="button" aria-label={`Back to ${step.label}`} onClick={() => onStepClick(i)} className={cn('flex min-w-0 touch-target items-center gap-3 rounded-md p-1 hover:bg-hover', orientation === 'vertical' && 'w-full')}>
                  {content}
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-3 p-1">{content}</span>
              )}
              {orientation === 'horizontal' && i < steps.length - 1 && (
                <span aria-hidden="true" className="h-0.5 min-w-4 flex-1 overflow-hidden rounded-full bg-track">
                  <motion.span className="block h-full origin-left bg-accent" initial={false} animate={{ scaleX: done ? 1 : 0 }} transition={{ duration: duration.panel }} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function usageTone(used: number, limit: number): 'ok' | 'warning' | 'full' {
  if (limit <= 0 || used >= limit) return 'full';
  return used / limit >= 0.8 ? 'warning' : 'ok';
}
const usageColour = { ok: 'var(--accent)', warning: 'var(--signal)', full: 'var(--negative)' };
const usageNote = { ok: '', warning: 'Running low', full: 'Limit reached' };

interface UsageProps {
  label: string;
  used: number;
  limit: number;
  unit?: string;
  loading?: boolean;
  error?: string;
  action?: ReactNode;
  className?: string;
}

export function UsageMeter({ label, used, limit, unit, loading, error, action, className }: UsageProps) {
  const tone = usageTone(used, limit);
  const ratio = limit > 0 ? Math.min(1, used / limit) : 1;
  if (loading) return <SkeletonBlock label={`Loading ${label}`} className={cn('flex flex-col gap-2', className)}><Skeleton className="w-1/3" /><Skeleton className="h-2.5 rounded-full" /></SkeletonBlock>;
  if (error) return <div className={className}><p className="text-label text-fg-soft">{label}</p><ErrorText>{error}</ErrorText></div>;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-label font-medium text-fg-soft">{label}</span>
        <span className="text-label text-fg tabular">
          <strong className="font-semibold">{formatNumber(used)}</strong>
          <span className="text-fg-muted"> of {formatNumber(limit)}{unit ? ` ${unit}` : ''}</span>
        </span>
      </div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={Math.max(limit, 1)} aria-valuenow={Math.min(used, Math.max(limit, 1))} aria-valuetext={`${used} of ${limit}${unit ? ` ${unit}` : ''}`} className="h-2.5 overflow-hidden rounded-full bg-track">
        <motion.div className="h-full origin-left rounded-full" style={{ background: usageColour[tone], width: `${ratio * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: duration.story, ease: [...ease.out] }} />
      </div>
      {(tone !== 'ok' || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={cn('text-label font-medium', tone === 'full' ? 'text-negative' : 'text-warning')}>{usageNote[tone]}</span>
          {action}
        </div>
      )}
    </div>
  );
}

export function UsageRing({ label, used, limit, unit, loading, error, action, className }: UsageProps) {
  const tone = usageTone(used, limit);
  const ratio = limit > 0 ? Math.min(1, used / limit) : 1;
  const r = 42;
  return (
    <div className={cn('flex items-center gap-4', className)} aria-busy={loading || undefined}>
      <div
        {...(loading || error ? {} : { role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': Math.max(limit, 1), 'aria-valuenow': Math.min(used, Math.max(limit, 1)), 'aria-valuetext': `${used} of ${limit}` })}
        className="relative size-24 shrink-0"
      >
        {loading ? (
          <Skeleton className="size-full rounded-full" />
        ) : (
          <>
            <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r={r} fill="none" stroke="var(--track)" strokeWidth="9" />
              {!error && ratio > 0 && (
                <motion.circle cx="50" cy="50" r={r} fill="none" stroke={usageColour[tone]} strokeWidth="9" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: ratio }} transition={{ duration: duration.storyLong, ease: [...ease.out] }} />
              )}
            </svg>
            <span aria-hidden="true" className="absolute inset-0 grid place-items-center font-display text-card-title font-semibold text-fg tabular">
              {error ? '–' : `${Math.round((limit > 0 ? used / limit : 1) * 100)}%`}
            </span>
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium text-fg">{label}</p>
        {error ? <ErrorText>{error}</ErrorText> : loading ? <Skeleton className="w-24" /> : (
          <p className="text-label text-fg-muted tabular">
            {formatNumber(used)} of {formatNumber(limit)}{unit ? ` ${unit}` : ''}
          </p>
        )}
        {!loading && !error && tone !== 'ok' && <p className={cn('text-label font-medium', tone === 'full' ? 'text-negative' : 'text-warning')}>{usageNote[tone]}</p>}
        {action}
      </div>
    </div>
  );
}
