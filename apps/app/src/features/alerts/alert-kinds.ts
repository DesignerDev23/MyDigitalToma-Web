import type { Alert } from '@mdt/api';
import { ScanSearch, TrendingDown, type LucideIcon } from 'lucide-react';
import { plural } from '../../lib/labels';

export type AlertKind = Alert['kind'];

export const alertKinds: Record<AlertKind, { label: string; icon: LucideIcon; summary: string }> = {
  watched_word: {
    label: 'Watched word',
    icon: ScanSearch,
    summary: 'Fires once for each mention from the last 2 days that contains your phrase.',
  },
  negative_spike: {
    label: 'Negative spike',
    icon: TrendingDown,
    summary: 'Fires at most once a day when negative mentions in the last 24 hours reach your threshold and are higher than the 24 hours before.',
  },
};

export function alertRule(a: Pick<Alert, 'kind' | 'phrase' | 'threshold'>) {
  if (a.kind === 'watched_word') return `When a mention contains “${a.phrase ?? ''}”`;
  return `When ${plural(a.threshold ?? 5, 'negative mention')} or more arrive in 24 hours`;
}
