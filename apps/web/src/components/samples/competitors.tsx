'use client';

import { useState } from 'react';
import { netSentiment, sampleBrands, sampleTrend } from '../../content/sample';
import { LazyMultiLineChart } from '../lazy-charts';
import { labelClass, SampleFrame } from './kit';

const windows = { '7': 0.25, '30': 1, '90': 2.6 } as const;
const skew: Record<keyof typeof windows, number[]> = { '7': [1.3, 0.8, 1.1], '30': [1, 1, 1], '90': [0.85, 1.25, 0.7] };
const colours = ['var(--chart-1)', 'var(--chart-5)', 'var(--chart-6)'];

export default function CompetitorsSample() {
  const [days, setDays] = useState<keyof typeof windows>('30');
  const brands = sampleBrands.map((b, i) => {
    const f = windows[days] * skew[days][i]!;
    const shift = days === '7' ? 1.2 - i * 0.15 : days === '90' ? 0.9 + i * 0.1 : 1;
    const s = {
      positive: Math.round(b.positive * f * shift),
      negative: Math.round(b.negative * f * (2 - shift)),
      neutral: Math.round(b.neutral * f),
      mixed: Math.round(b.mixed * f),
    };
    return { ...b, ...s, mentions: s.positive + s.negative + s.neutral + s.mixed, previous: Math.round(b.previous * windows[days]) };
  });
  const total = brands.reduce((sum, b) => sum + b.mentions, 0);
  const trend = sampleTrend.slice(-10).map((d, i) => ({
    key: d.key,
    label: `${i + 1}`,
    values: Object.fromEntries(brands.map((b, j) => [b.id, Math.max(1, Math.round((b.mentions / Number(days)) * (0.7 + ((i + j * 3) % 5) * 0.15)))])),
  }));

  return (
    <SampleFrame
      controls={
        <>
          <div>
            <p id="cmp-window" className={labelClass}>Comparison window</p>
            <div role="group" aria-labelledby="cmp-window" className="flex flex-wrap gap-2">
              {(Object.keys(windows) as Array<keyof typeof windows>).map((w) => (
                <button key={w} type="button" className="toggle" aria-pressed={days === w} onClick={() => setDays(w)}>{w} days</button>
              ))}
            </div>
            <p className="mt-3 text-label text-fg-soft">The product accepts any window from 1 to 365 days.</p>
          </div>
          <div>
            <p className="text-label text-fg-soft">Total mentions compared</p>
            <p className="font-display text-metric font-semibold text-fg tabular">{total}</p>
          </div>
          <p className="rounded-md border-l-2 border-signal bg-card p-3 text-label text-fg-body">Competitor mentions use your monthly mention allowance.</p>
        </>
      }
    >
      <div aria-hidden="true" className="flex h-4 gap-1 overflow-hidden rounded-full">
        {brands.map((b, i) => <span key={b.id} className="h-full basis-0" style={{ flexGrow: b.mentions, background: colours[i] }} />)}
      </div>
      <div className="mt-5 overflow-x-auto" role="region" aria-label="Sample competitor comparison" tabIndex={0}>
        <table className="w-full min-w-110 text-left">
          <thead>
            <tr className="border-b text-label text-fg-soft">
              <th scope="col" className="py-2">Brand</th>
              <th scope="col" className="py-2 text-right">Mentions</th>
              <th scope="col" className="py-2 text-right">Share of voice</th>
              <th scope="col" className="py-2 text-right">Net sentiment</th>
              <th scope="col" className="py-2 text-right">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {brands.map((b, i) => {
              const net = netSentiment(b);
              const change = Math.round(((b.mentions - b.previous) / b.previous) * 100);
              return (
                <tr key={b.id}>
                  <th scope="row" className="py-3 font-medium text-fg">
                    <span aria-hidden="true" className="mr-2 inline-block size-2.5 rounded-full" style={{ background: colours[i] }} />
                    {b.name}{b.own && <span className="text-label text-fg-muted"> (you)</span>}
                  </th>
                  <td className="py-3 text-right tabular">{b.mentions}</td>
                  <td className="py-3 text-right font-semibold text-fg tabular">{Math.round((b.mentions / total) * 100)}%</td>
                  <td className="py-3 text-right font-semibold text-fg tabular">{net > 0 ? '+' : ''}{net}</td>
                  <td className="py-3 text-right tabular">{change > 0 ? '+' : ''}{change}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-6">
        <LazyMultiLineChart
          title="Mentions by brand"
          description="Sample daily counts"
          summary={brands.map((b) => `${b.name}: ${b.mentions}`).join('; ')}
          data={trend}
          series={brands.map((b, i) => ({ key: b.id, label: b.name, colour: colours[i] }))}
          height={220}
        />
      </div>
    </SampleFrame>
  );
}
