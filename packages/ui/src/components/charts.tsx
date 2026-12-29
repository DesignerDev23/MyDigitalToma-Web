'use client';

import { ChartColumn, Download, Table2 } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '../lib/cn';
import { formatNumber } from '../lib/format';
import { Button, IconButton } from './button';
import { ChartSkeleton, SkeletonBlock, StateView } from './feedback';

export const chartPalette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'] as const;

export const sentimentColours: Record<string, string> = {
  positive: 'var(--positive)',
  negative: 'var(--negative)',
  neutral: 'var(--fair)',
  mixed: 'var(--chart-5)',
  fair: 'var(--fair)',
  pending: 'var(--pending)',
  unanalysed: 'var(--pending)',
};

export function downloadChartPng(container: HTMLElement, filename: string): Promise<void> {
  const svg = container.querySelector<SVGSVGElement>('svg.recharts-surface');
  if (!svg) return Promise.reject(new Error('No chart to download'));
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const source = [svg, ...svg.querySelectorAll('*')];
  const target = [clone, ...clone.querySelectorAll('*')];
  source.forEach((node, i) => {
    const style = getComputedStyle(node);
    const copy = target[i] as SVGElement | undefined;
    if (!copy) return;
    for (const prop of ['fill', 'stroke', 'font-size', 'font-family', 'font-weight']) copy.style.setProperty(prop, style.getPropertyValue(prop));
  });
  const { width, height } = svg.getBoundingClientRect();
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  const background = getComputedStyle(container).getPropertyValue('--card').trim();
  const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  return new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      }
      URL.revokeObjectURL(url);
      canvas.toBlob((png) => {
        if (!png) return reject(new Error('Could not create the image'));
        const link = document.createElement('a');
        link.href = URL.createObjectURL(png);
        link.download = `${filename}.png`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        resolve();
      }, 'image/png');
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not create the image'));
    };
    image.src = url;
  });
}

export interface ChartTable {
  columns: string[];
  rows: Array<{ key: string; cells: Array<string | number> }>;
}

export interface ChartFrameProps {
  title: string;
  description?: string;
  summary: string;
  table: ChartTable;
  onRowSelect?: (key: string) => void;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  empty?: boolean;
  downloadable?: boolean;
  onDownloadError?: () => void;
  legend?: Array<{ label: string; colour: string; value?: number; key?: string }>;
  height?: number;
  toolbar?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ChartFrame({ title, description, summary, table, onRowSelect, loading, error, onRetry, empty, downloadable, onDownloadError, legend, height = 260, toolbar, children, className }: ChartFrameProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const ready = !loading && !error && !empty;
  return (
    <figure aria-labelledby={`${id}-title`} className={cn('depth-card p-surface m-0 flex min-w-0 flex-col gap-4 rounded-lg', className)}>
      <figcaption className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-card-title">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-label text-fg-muted">{description}</p>}
          <span id={`${id}-summary`} className="sr-only">
            {summary}
          </span>
        </div>
        {ready && (
          <div className="flex items-center gap-1">
            {toolbar}
            {downloadable && view === 'chart' && (
              <IconButton size="sm" icon={Download} label={`Download ${title} as an image`} onClick={() => ref.current && downloadChartPng(ref.current, title.toLowerCase().replace(/\W+/g, '-')).catch(() => onDownloadError?.())} />
            )}
            <Button variant="ghost" size="sm" icon={view === 'chart' ? Table2 : ChartColumn} aria-pressed={view === 'table'} onClick={() => setView(view === 'chart' ? 'table' : 'chart')}>
              {view === 'chart' ? 'Table' : 'Chart'}
            </Button>
          </div>
        )}
      </figcaption>
      {loading ? (
        <SkeletonBlock label={`Loading ${title}`}>
          <ChartSkeleton />
        </SkeletonBlock>
      ) : error ? (
        <StateView kind="error" description={error} onRetry={onRetry} compact />
      ) : empty ? (
        <StateView kind="empty" icon={ChartColumn} title="No data yet" description="This chart fills in as mentions are collected." compact />
      ) : view === 'table' ? (
        <div className="overflow-auto" style={{ maxHeight: height + 80 }} tabIndex={0} role="region" aria-label={`${title} table`}>
          <table className="w-full text-left text-body">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-subtle">
              <tr>
                {table.columns.map((c, i) => (
                  <th key={c} scope="col" className={cn('px-3 py-2 text-label font-semibold text-fg-soft', i > 0 && 'text-right')}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {table.rows.map((row) => (
                <tr key={row.key}>
                  {row.cells.map((cell, i) => (
                    <td key={i} className={cn('px-3 py-2', i > 0 && 'text-right tabular')}>
                      {i === 0 && onRowSelect ? (
                        <button type="button" onClick={() => onRowSelect(row.key)} className="text-left text-accent-text underline-offset-4 hover:underline">
                          {cell}
                        </button>
                      ) : typeof cell === 'number' ? (
                        formatNumber(cell)
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div ref={ref} role="img" aria-labelledby={`${id}-title ${id}-summary`} className="min-w-0 w-full [&_.recharts-surface]:overflow-visible" style={{ height }}>
            <ResponsiveContainer width="99%" height={height} initialDimension={{ width: 320, height }}>
              {children as ReactElement}
            </ResponsiveContainer>
          </div>
          {legend && (
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-label">
              {legend.map((item) => {
                const inner = (
                  <>
                    <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: item.colour }} />
                    <span className="text-fg-soft">{item.label}</span>
                    {item.value !== undefined && <span className="font-semibold text-fg tabular">{formatNumber(item.value)}</span>}
                  </>
                );
                return (
                  <li key={item.label}>
                    {onRowSelect && item.key ? (
                      <button type="button" onClick={() => onRowSelect(item.key!)} className="flex min-h-8 items-center gap-2 rounded-sm px-1 hover:bg-hover">
                        {inner}
                      </button>
                    ) : (
                      <span className="flex min-h-8 items-center gap-2">{inner}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </figure>
  );
}

const axisProps = {
  stroke: 'var(--border)',
  tick: { fill: 'var(--fg-muted)', fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const;

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: ReadonlyArray<{ name?: unknown; value?: unknown; color?: string; payload?: { colour?: string; label?: string } }>; label?: unknown }) {
  if (!active || !payload?.length) return null;
  const heading = label ?? payload[0]?.payload?.label;
  return (
    <div className="depth-raised rounded-md px-3 py-2 text-label">
      {heading !== undefined && <p className="mb-1 font-semibold text-fg">{String(heading)}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-fg-soft">
          <span className="size-2 rounded-full" style={{ background: p.payload?.colour ?? p.color }} />
          {String(p.name)}
          <span className="ml-auto pl-3 font-semibold text-fg tabular">{formatNumber(Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}

type FrameRest = Omit<ChartFrameProps, 'children' | 'table' | 'empty' | 'onRowSelect'>;

function useAnimation() {
  return !useReducedMotion();
}

export interface TrendPoint {
  key: string;
  label: string;
  value: number;
}

export function TrendChart({ data, seriesLabel = 'Mentions', onSelect, colour = chartPalette[0], ...frame }: FrameRest & { data: TrendPoint[]; seriesLabel?: string; onSelect?: (key: string) => void; colour?: string }) {
  const gradient = useId().replace(/:/g, '');
  const animate = useAnimation();
  return (
    <ChartFrame {...frame} empty={!data.some((d) => d.value > 0)} onRowSelect={onSelect} table={{ columns: ['Date', seriesLabel], rows: data.map((d) => ({ key: d.key, cells: [d.label, d.value] })) }}>
      <AreaChart
        data={data}
        accessibilityLayer={false}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        onClick={(state) => {
          const raw = state?.activeTooltipIndex;
          if (raw === undefined || raw === null) return;
          const point = data[Number(raw)];
          if (onSelect && point) onSelect(point.key);
        }}
        className={onSelect ? 'cursor-pointer' : undefined}
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colour} stopOpacity={0.28} />
            <stop offset="100%" stopColor={colour} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={24} />
        <YAxis {...axisProps} width={40} allowDecimals={false} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '4 4' }} />
        <Area type="monotone" dataKey="value" name={seriesLabel} stroke={colour} strokeWidth={2} fill={`url(#${gradient})`} isAnimationActive={animate} animationDuration={800} activeDot={{ r: 5, fill: 'var(--signal)', stroke: 'var(--card)', strokeWidth: 2 }} />
      </AreaChart>
    </ChartFrame>
  );
}

export interface CategoryDatum {
  key: string;
  label: string;
  value: number;
  colour?: string;
}

export function DonutChart({ data, valueLabel = 'Mentions', onSelect, centreLabel = 'Total', ...frame }: FrameRest & { data: CategoryDatum[]; valueLabel?: string; onSelect?: (key: string) => void; centreLabel?: string }) {
  const animate = useAnimation();
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const coloured = data.map((d, i) => ({ ...d, colour: d.colour ?? chartPalette[i % chartPalette.length]! }));
  return (
    <ChartFrame {...frame} empty={total === 0} onRowSelect={onSelect} legend={coloured.map((d) => ({ label: d.label, colour: d.colour, value: d.value, key: d.key }))} table={{ columns: ['Category', valueLabel, 'Share'], rows: coloured.map((d) => ({ key: d.key, cells: [d.label, d.value, `${total ? Math.round((d.value / total) * 100) : 0}%`] })) }}>
      <PieChart accessibilityLayer={false}>
        <Pie data={coloured} dataKey="value" nameKey="label" innerRadius="68%" outerRadius="92%" paddingAngle={2} cornerRadius={4} stroke="var(--card)" strokeWidth={2} isAnimationActive={animate} animationDuration={800} rootTabIndex={-1} onClick={(_, index) => onSelect && coloured[index] && onSelect(coloured[index].key)} className={onSelect ? 'cursor-pointer outline-none [&_*]:outline-none' : 'outline-none'}>
          {coloured.map((d) => (
            <Cell key={d.key} fill={d.colour} />
          ))}
        </Pie>
        <Tooltip content={<ChartTooltip />} />
        <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" fill="var(--fg)" fontSize={26} fontWeight={600} className="font-display tabular">
          {formatNumber(total)}
        </text>
        <text x="50%" y="60%" textAnchor="middle" dominantBaseline="middle" fill="var(--fg-muted)" fontSize={12}>
          {centreLabel}
        </text>
      </PieChart>
    </ChartFrame>
  );
}

export function BarListChart({ data, valueLabel = 'Mentions', onSelect, colour = chartPalette[0], ...frame }: FrameRest & { data: CategoryDatum[]; valueLabel?: string; onSelect?: (key: string) => void; colour?: string }) {
  const animate = useAnimation();
  return (
    <ChartFrame height={Math.max(160, data.length * 40 + 20)} {...frame} empty={!data.some((d) => d.value > 0)} onRowSelect={onSelect} table={{ columns: ['Category', valueLabel], rows: data.map((d) => ({ key: d.key, cells: [d.label, d.value] })) }}>
      <BarChart data={data} layout="vertical" accessibilityLayer={false} margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap={10}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" {...axisProps} width={120} tick={{ fill: 'var(--fg-soft)', fontSize: 12 }} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
        <Bar dataKey="value" name={valueLabel} radius={[0, 6, 6, 0]} background={{ fill: 'var(--track)', radius: 6 }} isAnimationActive={animate} animationDuration={700} onClick={(_, index) => onSelect && data[index] && onSelect(data[index].key)} className={onSelect ? 'cursor-pointer' : undefined}>
          {data.map((d) => (
            <Cell key={d.key} fill={d.colour ?? colour} />
          ))}
        </Bar>
      </BarChart>
    </ChartFrame>
  );
}

export interface Series {
  key: string;
  label: string;
  colour?: string;
}

export function MultiLineChart({ data, series, onSelect, ...frame }: FrameRest & { data: Array<{ key: string; label: string; values: Record<string, number> }>; series: Series[]; onSelect?: (key: string) => void }) {
  const animate = useAnimation();
  const coloured = series.map((s, i) => ({ ...s, colour: s.colour ?? chartPalette[i % chartPalette.length]! }));
  const rows = data.map((d) => ({ key: d.key, label: d.label, ...d.values }));
  return (
    <ChartFrame {...frame} empty={!data.some((d) => Object.values(d.values).some((v) => v > 0))} onRowSelect={onSelect} legend={coloured.map(({ label, colour }) => ({ label, colour }))} table={{ columns: ['Date', ...coloured.map((s) => s.label)], rows: data.map((d) => ({ key: d.key, cells: [d.label, ...coloured.map((s) => d.values[s.key] ?? 0)] })) }}>
      <LineChart data={rows} accessibilityLayer={false} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={24} />
        <YAxis {...axisProps} width={40} allowDecimals={false} />
        <Tooltip content={<ChartTooltip />} />
        {coloured.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.colour} strokeWidth={2} strokeDasharray={i > 2 ? '6 4' : undefined} dot={false} isAnimationActive={animate} animationDuration={800} />
        ))}
      </LineChart>
    </ChartFrame>
  );
}
