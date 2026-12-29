import type { Report } from '@mdt/api';
import { formatDate } from '@mdt/ui';
import { dayKey, humanise, isActiveRun } from '../../lib/labels';

export const POLL_MS = 3000;

/** Report periods are date columns, so they are always read in UTC. */
const utcDay = (value: string) => new Date(`${dayKey(value)}T00:00:00Z`);

export const monthKey = (value: string) => dayKey(value).slice(0, 7);

export function monthLabel(month: string) {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  return new Intl.DateTimeFormat('en-NG', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

export const reportTitle = (report: Pick<Report, 'period_start'>) => `${monthLabel(monthKey(report.period_start))} report`;

export function reportPeriod(report: Pick<Report, 'period_start' | 'period_end'>) {
  return `${formatDate(utcDay(report.period_start), 'UTC')} to ${formatDate(utcDay(report.period_end), 'UTC')}`;
}

/** period_end is the last day of the month, inclusive. */
export function periodRange(report: Pick<Report, 'period_start' | 'period_end'>) {
  return { from: `${dayKey(report.period_start)}T00:00:00.000Z`, to: `${dayKey(report.period_end)}T23:59:59.999Z` };
}

export const currentMonth = (now = new Date()) => now.toISOString().slice(0, 7);

/** The current month followed by earlier months. */
export function recentMonths(count = 24, now = new Date()) {
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
}

const triggers: Record<Report['trigger'], string> = {
  manual: 'Created on request',
  schedule: 'Automatic monthly report',
  platform: 'Created by MyDigitalToma support',
};
export const triggerLabel = (trigger: string) => triggers[trigger as Report['trigger']] ?? humanise(trigger);

export const isPreparing = (report: Pick<Report, 'status'>) => isActiveRun(report.status);
