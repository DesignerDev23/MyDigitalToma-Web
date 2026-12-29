'use client';

import { motion } from 'motion/react';
import { Bookmark, Check, Download, ExternalLink, FileText, FileX, Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { formatDate, formatNaira } from '../lib/format';
import { transitions } from '../motion/presets';
import { Button, IconButton } from './button';
import { Badge, SentimentChip } from './data';
import { Skeleton, SkeletonBlock, StateView } from './feedback';
import { Icon, IconTile, Spinner, sourceInfo } from './icon';

export const safeUrl = (url: string | null | undefined): string | undefined => {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
};

export interface MentionCardData {
  id: string;
  title: string | null;
  excerpt?: string | null;
  summary?: string | null;
  source: string;
  author?: string | null;
  sentiment?: string | null;
  topic?: string | null;
  published_at?: string | null;
  created_at: string;
  canonical_url?: string | null;
  discovery_method?: string | null;
  analysis_status?: string | null;
  relevant?: boolean | null;
  bookmarked_at?: string | null;
  tags?: string[] | null;
}

export interface MentionCardProps {
  mention: MentionCardData;
  onOpen?: () => void;
  onBookmark?: (next: boolean) => void;
  bookmarkPending?: boolean;
  error?: string;
  disabled?: boolean;
  timeZone?: string;
  shared?: boolean;
  actions?: ReactNode;
  className?: string;
}

export const foundBySearch = (method?: string | null) => method === 'smart_search' || method === 'apify';

export function MentionCard({ mention, onOpen, onBookmark, bookmarkPending, error, disabled, timeZone, shared = false, actions, className }: MentionCardProps) {
  const source = sourceInfo(mention.source);
  const title = mention.title?.trim() || 'Untitled mention';
  const date = mention.published_at ?? mention.created_at;
  const url = safeUrl(mention.canonical_url);
  const bookmarked = !!mention.bookmarked_at;
  const muted = mention.relevant === false;
  const body = mention.summary || mention.excerpt;
  return (
    <motion.article
      layoutId={shared ? `mention-${mention.id}` : undefined}
      transition={transitions.shared}
      className={cn(
        'depth-card p-surface relative flex h-full flex-col gap-4 rounded-lg transition-[box-shadow,border-color]',
        onOpen && !disabled && 'hover:border-border-strong hover:shadow-raised has-[[data-open]:focus-visible]:outline-2 has-[[data-open]:focus-visible]:outline-offset-2 has-[[data-open]:focus-visible]:outline-focus',
        muted && 'border-dashed bg-subtle shadow-none',
        error && 'border-negative',
        className,
      )}
    >
      <header className="flex items-start gap-3">
        <IconTile icon={source.icon} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-label font-semibold text-fg">{source.label}</p>
          <p className="truncate text-label text-fg-muted">
            <time dateTime={date}>{formatDate(date, timeZone)}</time>
            {mention.author && ` · ${mention.author}`}
          </p>
        </div>
        {onBookmark && (
          <IconButton
            size="sm"
            icon={Bookmark}
            label={bookmarked ? 'Remove bookmark' : 'Bookmark'}
            aria-pressed={bookmarked}
            loading={bookmarkPending}
            disabled={disabled}
            onClick={() => onBookmark(!bookmarked)}
            className={cn('relative z-10 -mt-1 -mr-2', bookmarked && 'text-accent-text [&_path]:fill-current')}
          />
        )}
      </header>
      <div className="flex-1">
        <h3 className={cn('line-clamp-2 text-card-title', muted && 'text-fg-soft')}>
          {onOpen ? (
            <button type="button" data-open="" disabled={disabled} onClick={onOpen} className="text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none">
              {title}
            </button>
          ) : (
            title
          )}
        </h3>
        {body && <p className="mt-2 line-clamp-3 text-body text-fg-soft">{body}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SentimentChip sentiment={mention.sentiment} />
        {mention.topic && <Badge tone="info">{mention.topic}</Badge>}
        {foundBySearch(mention.discovery_method) && (
          <Badge tone="pending" icon={Search}>
            Found by search
          </Badge>
        )}
        {muted && <Badge tone="pending">Not relevant</Badge>}
        {mention.tags?.map((tag) => (
          <span key={tag} className="text-label text-fg-muted">
            #{tag}
          </span>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-label text-negative">
          {error}
        </p>
      )}
      {(url || actions) && (
        <footer className="relative z-10 flex flex-wrap items-center gap-3 border-t pt-3">
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-control-sm items-center gap-1.5 rounded-sm text-label font-medium text-accent-text hover:underline">
              Open original <Icon icon={ExternalLink} size={14} />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
          {actions && <div className="ml-auto flex gap-2">{actions}</div>}
        </footer>
      )}
    </motion.article>
  );
}

export function MentionCardSkeleton() {
  return (
    <SkeletonBlock label="Loading mention" className="depth-card p-surface flex flex-col gap-4 rounded-lg">
      <div className="flex gap-3">
        <Skeleton className="size-8 rounded-md" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="w-1/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <Skeleton className="h-6 w-4/5" />
      <Skeleton />
      <Skeleton className="w-3/4" />
      <Skeleton className="h-6 w-24 rounded-full" />
    </SkeletonBlock>
  );
}

export interface PlanCardProps {
  name: string;
  description?: string | null;
  priceKobo: number;
  features: Array<{ label: string; included?: boolean }>;
  actionLabel: string;
  onAction?: () => void;
  current?: boolean;
  highlighted?: boolean;
  highlightLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  error?: string;
  footer?: ReactNode;
  className?: string;
}

export function PlanCardSkeleton() {
  return (
    <SkeletonBlock label="Loading plan" className="depth-card flex flex-col gap-5 rounded-xl p-7">
      <Skeleton className="h-7 w-1/3" />
      <Skeleton className="h-10 w-1/2" />
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} />
      ))}
      <Skeleton className="h-11 rounded-md" />
    </SkeletonBlock>
  );
}

export function PlanCard({ name, description, priceKobo, features, actionLabel, onAction, current, highlighted, highlightLabel, loading, disabled, error, footer, className }: PlanCardProps) {
  return (
    <article
      data-theme={highlighted ? 'dark' : undefined}
      data-surface={highlighted ? 'ink' : undefined}
      className={cn(
        'relative flex h-full flex-col gap-6 rounded-xl p-7 transition-[box-shadow,transform]',
        highlighted ? 'brand-gradient shadow-raised' : 'depth-card',
        current && 'ring-2 ring-accent',
        className,
      )}
    >
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-section">{name}</h3>
          {(highlightLabel || current) && (
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-label font-semibold', highlighted ? 'bg-signal text-on-signal' : 'bg-tint text-accent-text')}>
              {current ? 'Current plan' : highlightLabel}
            </span>
          )}
        </div>
        {description && <p className="text-body text-fg-soft">{description}</p>}
      </header>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-metric font-semibold tracking-tight text-fg tabular">{formatNaira(priceKobo)}</span>
        <span className="text-label text-fg-muted">/ month</span>
      </p>
      <ul className="flex flex-1 flex-col gap-3 border-t pt-6">
        {features.map((f) => (
          <li key={f.label} className={cn('flex gap-3 text-body', f.included === false ? 'text-fg-muted' : 'text-fg-body')}>
            <Icon icon={f.included === false ? X : Check} size={18} className={cn('mt-0.5', f.included !== false && 'text-accent-text')} />
            <span className="tabular">
              {f.label}
              {f.included === false && <span className="sr-only"> (not included)</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <Button variant={current ? 'secondary' : highlighted ? 'primary' : 'secondary'} className="w-full" onClick={onAction} loading={loading} disabled={disabled || current || !onAction}>
          {actionLabel}
        </Button>
        {error && (
          <p role="alert" className={cn('rounded-sm px-3 py-2 text-label', highlighted ? 'bg-negative-surface text-negative' : 'text-negative')}>
            {error}
          </p>
        )}
        {footer}
      </div>
    </article>
  );
}

export interface FilePreviewProps {
  name: string;
  src?: string;
  mimeType?: string;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  onDownload?: () => void;
  downloading?: boolean;
  onRetry?: () => void;
  error?: string;
  className?: string;
}

export function FilePreview({ name, src, mimeType = 'application/pdf', status, onDownload, downloading, onRetry, error, className }: FilePreviewProps) {
  const busy = status === 'pending' || status === 'generating';
  const safeSrc = src?.startsWith('blob:') ? src : undefined;
  return (
    <section aria-label={`Preview of ${name}`} aria-busy={busy || undefined} className={cn('depth-card flex flex-col overflow-hidden rounded-lg', className)}>
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <IconTile icon={status === 'failed' ? FileX : FileText} size="sm" tone={status === 'failed' ? 'negative' : undefined} />
        <p className="min-w-0 flex-1 truncate font-medium text-fg">{name}</p>
        {onDownload && (
          <Button variant="secondary" size="sm" icon={Download} onClick={onDownload} loading={downloading} disabled={status !== 'completed'}>
            Download
          </Button>
        )}
      </div>
      <div className="min-h-96 flex-1 bg-subtle">
        {busy ? (
          <div role="status" className="grid min-h-96 place-content-center justify-items-center gap-4 text-fg-soft">
            <Spinner size={24} className="text-accent-text" />
            Preparing {name}
          </div>
        ) : status === 'failed' ? (
          <StateView kind="error" title="This file could not be prepared" description={error ?? 'Please try again.'} onRetry={onRetry} compact className="py-24" />
        ) : safeSrc && mimeType === 'application/pdf' ? (
          <iframe title={name} src={safeSrc} className="h-full min-h-[70dvh] w-full border-0" />
        ) : safeSrc && mimeType.startsWith('image/') ? (
          <img src={safeSrc} alt={name} className="mx-auto max-h-[70dvh] object-contain" />
        ) : (
          <div className="grid min-h-96 place-content-center justify-items-center gap-3 text-center text-fg-soft">
            <IconTile icon={FileText} size="lg" active />
            <p>Preview is not available for this file.</p>
            <p className="text-label text-fg-muted">Download it to open it.</p>
          </div>
        )}
      </div>
    </section>
  );
}
