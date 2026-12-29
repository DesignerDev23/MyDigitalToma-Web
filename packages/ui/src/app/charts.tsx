import { lazy, Suspense, type ComponentProps, type ComponentType } from 'react';
import type * as Charts from '../components/charts';
import { useToast } from '../components/feedback';
import { ChartLoading } from './kit';

export type { CategoryDatum, TrendPoint } from '../components/charts';

export const sentimentColours: Record<string, string> = {
  positive: 'var(--positive)',
  negative: 'var(--negative)',
  neutral: 'var(--fair)',
  mixed: 'var(--chart-5)',
  fair: 'var(--fair)',
  pending: 'var(--pending)',
};
export const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];

function lazyChart<K extends 'TrendChart' | 'DonutChart' | 'BarListChart' | 'MultiLineChart'>(name: K) {
  type P = ComponentProps<(typeof Charts)[K]>;
  const Loaded = lazy(async () => ({ default: (await import('../components/charts'))[name] as unknown as ComponentType<object> }));
  return function Chart(props: P) {
    const toast = useToast();
    const all = { ...props, onDownloadError: () => toast.error('Could not save the chart image', 'Please try again.') };
    return (
      <Suspense fallback={<ChartLoading className={props.className} />}>
        <Loaded {...all} />
      </Suspense>
    );
  };
}

export const TrendChart = lazyChart('TrendChart');
export const DonutChart = lazyChart('DonutChart');
export const BarListChart = lazyChart('BarListChart');
export const MultiLineChart = lazyChart('MultiLineChart');

export function summarise(title: string, data: Array<{ label: string; value: number }>) {
  if (!data.length) return `${title}: no data yet.`;
  const top = [...data].sort((a, b) => b.value - a.value).slice(0, 3);
  return `${title}. ${top.map((d) => `${d.label}: ${d.value}`).join(', ')}.`;
}
