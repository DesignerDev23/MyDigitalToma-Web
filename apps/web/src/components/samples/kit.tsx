'use client';

import { SampleBadge } from '@mdt/ui';
import type { ReactNode } from 'react';
import { SentimentPill } from '../bento-visuals';
import { SiteIcon } from '../icons';
import { sourceLabel, type SentimentValue } from '../../lib/sources';

export { SampleBadge, SentimentPill };

export function SampleFrame({ controls, children }: { controls: ReactNode; children: ReactNode }) {
  return (
    <div className="grid overflow-hidden rounded-xl border bg-card shadow-raised lg:grid-cols-12">
      <div className="space-y-6 border-b bg-subtle p-5 sm:p-7 lg:col-span-4 lg:border-r lg:border-b-0">{controls}</div>
      <div className="min-w-0 p-5 sm:p-7 lg:col-span-8">
        <div className="mb-4 flex justify-end">
          <SampleBadge />
        </div>
        {children}
      </div>
    </div>
  );
}

export function Row({ source, title, sentiment, muted, meta }: { source: string; title: string; sentiment?: SentimentValue; muted?: boolean; meta?: ReactNode }) {
  return (
    <div className={`flex flex-wrap items-start gap-3 py-3 ${muted ? 'bg-subtle px-2' : ''}`}>
      <SiteIcon name={source} size={18} className="mt-0.5 text-accent-text" />
      <div className="min-w-40 flex-1">
        <p className={muted ? 'text-fg-soft' : 'font-medium text-fg'}>{title}</p>
        <p className="text-label text-fg-muted">
          {sourceLabel(source)}
          {meta && <> · {meta}</>}
        </p>
      </div>
      {sentiment && <SentimentPill value={sentiment} />}
    </div>
  );
}

export const labelClass = 'mb-2 block text-label font-semibold text-fg';

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
