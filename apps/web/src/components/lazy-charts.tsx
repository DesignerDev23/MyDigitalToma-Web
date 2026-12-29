'use client';

import type { BarListChart, DonutChart, MultiLineChart, TrendChart } from '@mdt/ui/charts';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';

function Placeholder({ title }: { title?: string }) {
  return (
    <div className="depth-card flex min-h-88 flex-col gap-4 rounded-lg p-5" role="status">
      <p className="font-display text-card-title font-semibold text-fg">{title ?? 'Chart'}</p>
      <div aria-hidden="true" className="flex flex-1 items-end gap-2">
        {[35, 55, 45, 70, 60, 80, 65, 90].map((h, i) => (
          <span key={i} className="skeleton flex-1" style={{ height: `${h}%` }} />
        ))}
      </div>
      <span className="sr-only">Loading chart</span>
    </div>
  );
}

function WhenVisible({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return setShow(true);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShow(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="min-w-0">
      {show ? children : <Placeholder title={title} />}
    </div>
  );
}

const loading = () => <Placeholder />;
const Trend = dynamic(() => import('@mdt/ui/charts').then((m) => m.TrendChart), { ssr: false, loading });
const Donut = dynamic(() => import('@mdt/ui/charts').then((m) => m.DonutChart), { ssr: false, loading });
const Bars = dynamic(() => import('@mdt/ui/charts').then((m) => m.BarListChart), { ssr: false, loading });
const Lines = dynamic(() => import('@mdt/ui/charts').then((m) => m.MultiLineChart), { ssr: false, loading });

export const LazyTrendChart = (props: ComponentProps<typeof TrendChart>) => (
  <WhenVisible title={props.title}>
    <Trend {...props} />
  </WhenVisible>
);
export const LazyDonutChart = (props: ComponentProps<typeof DonutChart>) => (
  <WhenVisible title={props.title}>
    <Donut {...props} />
  </WhenVisible>
);
export const LazyBarChart = (props: ComponentProps<typeof BarListChart>) => (
  <WhenVisible title={props.title}>
    <Bars {...props} />
  </WhenVisible>
);
export const LazyMultiLineChart = (props: ComponentProps<typeof MultiLineChart>) => (
  <WhenVisible title={props.title}>
    <Lines {...props} />
  </WhenVisible>
);
