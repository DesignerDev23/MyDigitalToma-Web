import { sentiments, type Comparison } from '@mdt/api';
import { Badge, Button, cn, EmptyState, Field, formatNumber, formatPercent, Icon, Input, SegmentedControl, sourceInfo } from '@mdt/ui';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';
import { MultiLineChart, palette, sentimentColours } from '../../components/charts';
import { FilterSelect, Panel } from '../../components/kit';
import { dayKey, fillDays, plural, sentimentLabel, sourceLabel, sourceOptions } from '../../lib/labels';

export type Brand = Comparison['brands'][number];

const presets = ['7', '30', '90'];
const daysRule = z.coerce.number({ error: 'Enter a number of days' }).int('Use whole days').min(1, 'Use at least 1 day').max(365, 'Use 365 days or fewer');

export function useComparisonFilters() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('days');
  const parsed = raw ? daysRule.safeParse(raw) : undefined;
  const days = parsed?.success ? parsed.data : 30;
  const source = params.get('source')?.trim().slice(0, 40) || undefined;
  const query = useMemo(() => (source ? { days, source } : { days }), [days, source]);
  const update = (key: 'days' | 'source', value: string | undefined) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  return { days, source, query, setDays: (d: number) => update('days', String(d)), setSource: (s: string | undefined) => update('source', s) };
}

export function ComparisonFilters({ filters }: { filters: ReturnType<typeof useComparisonFilters> }) {
  const isPreset = presets.includes(String(filters.days));
  const [customOpen, setCustomOpen] = useState(false);
  const custom = customOpen || !isPreset;
  const [draft, setDraft] = useState(String(filters.days));
  const [error, setError] = useState<string>();

  const apply = (e: FormEvent) => {
    e.preventDefault();
    const result = daysRule.safeParse(draft.trim() || Number.NaN);
    if (!result.success) return setError(result.error.issues[0]?.message);
    setError(undefined);
    filters.setDays(result.data);
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start">
      <SegmentedControl
        label="Comparison period"
        value={custom ? 'custom' : String(filters.days)}
        options={[...presets.map((p) => ({ value: p, label: `${p} days` })), { value: 'custom', label: 'Custom' }]}
        onValueChange={(v) => {
          setError(undefined);
          if (v === 'custom') {
            setDraft(String(filters.days));
            setCustomOpen(true);
          } else {
            setCustomOpen(false);
            filters.setDays(Number(v));
          }
        }}
      />
      {custom && (
        <form noValidate onSubmit={apply} className="flex items-start gap-2">
          <Field label="Number of days" error={error} className="w-40">
            <Input type="number" inputMode="numeric" min={1} max={365} step={1} value={draft} onChange={(e) => setDraft(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" className="mt-7">
            Apply
          </Button>
        </form>
      )}
      <FilterSelect label="Source" all="All sources" value={filters.source} onChange={filters.setSource} options={sourceOptions} className="lg:ml-auto lg:w-52" />
    </div>
  );
}

export const brandColour = (index: number) => palette[index % palette.length]!;

/** Own brand first so colours stay stable across the page. */
export const orderedBrands = (data: Comparison) => [...data.brands].sort((a, b) => Number(b.own) - Number(a.own) || b.mentions - a.mentions);

export function comparisonTrend(data: Comparison, brands: Brand[]) {
  const byDay = new Map<string, Record<string, number>>();
  for (const row of data.trend) {
    const key = dayKey(row.day);
    const values = byDay.get(key) ?? {};
    for (const [brand, count] of Object.entries(row)) {
      if (brand !== 'day' && typeof count === 'number') values[brand] = (values[brand] ?? 0) + count;
    }
    byDay.set(key, values);
  }
  const days = fillDays(
    [...byDay.keys()].map((day) => ({ day, count: 0 })),
    data.days,
  );
  return days.map((d) => ({ key: d.key, label: d.label, values: Object.fromEntries(brands.map((b) => [b.id, byDay.get(d.key)?.[b.id] ?? 0])) }));
}

export function ComparisonTrend({ data, brands, className }: { data: Comparison; brands: Brand[]; className?: string }) {
  const rows = useMemo(() => comparisonTrend(data, brands), [data, brands]);
  return (
    <MultiLineChart
      className={className}
      title="Change over time"
      description={`Daily mentions over the last ${plural(data.days, 'day')}.`}
      summary={`Daily mentions over ${plural(data.days, 'day')}. ${brands.map((b) => `${b.name}: ${b.mentions}`).join(', ')}.`}
      data={rows}
      series={brands.map((b, i) => ({ key: b.id, label: b.name, colour: brandColour(i) }))}
      downloadable
    />
  );
}

export function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="text-label text-fg-muted">No earlier data</span>;
  const rounded = Math.round(value * 10) / 10;
  return (
    <span className="inline-flex items-center gap-1 text-label font-medium text-fg-soft tabular">
      <Icon icon={rounded > 0 ? TrendingUp : rounded < 0 ? TrendingDown : Minus} size={14} />
      {rounded > 0 ? '+' : ''}
      {rounded}%<span className="sr-only"> compared with the previous period</span>
    </span>
  );
}

export function netLabel(value: number | null) {
  if (value === null) return 'Not available';
  const rounded = Math.round(value);
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

export function NetSentiment({ brand }: { brand: Brand }) {
  const total = sentiments.reduce((sum, s) => sum + brand.sentiment[s], 0);
  const value = brand.netSentiment;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium text-fg">{brand.name}</span>
        <span className={cn('font-display font-semibold tabular', value === null ? 'text-label text-fg-muted' : value > 0 ? 'text-positive' : value < 0 ? 'text-negative' : 'text-fg')}>{netLabel(value)}</span>
      </div>
      {total > 0 ? (
        <>
          <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-track">
            {sentiments.map((s) => brand.sentiment[s] > 0 && <span key={s} style={{ width: `${(brand.sentiment[s] / total) * 100}%`, background: sentimentColours[s] }} />)}
          </div>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-label text-fg-muted">
            {sentiments.map((s) => (
              <li key={s} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ background: sentimentColours[s] }} />
                {sentimentLabel(s)} <span className="text-fg-soft tabular">{formatNumber(brand.sentiment[s])}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-label text-fg-muted">No sentiment recorded in this period.</p>
      )}
    </div>
  );
}

export function BrandName({ brand, index, link = true }: { brand: Brand; index: number; link?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: brandColour(index) }} />
      {link && !brand.own ? (
        <Link to={`/competitors/${brand.id}`} className="truncate rounded-sm font-medium text-fg hover:text-accent-text hover:underline">
          {brand.name}
        </Link>
      ) : (
        <span className="truncate font-medium text-fg">{brand.name}</span>
      )}
      {brand.own && <Badge tone="info">You</Badge>}
    </span>
  );
}

export function RankList({ items, empty }: { items: Array<{ key: string; label: string; value: number; source?: boolean }>; empty: string }) {
  if (!items.length) return <p className="text-label text-fg-muted">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ol className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-label">
            {item.source && <Icon icon={sourceInfo(item.key).icon} size={14} className="text-fg-muted" />}
            <span className="min-w-0 flex-1 break-words text-fg-soft">{item.label}</span>
            <span className="font-semibold text-fg tabular">{formatNumber(item.value)}</span>
          </div>
          <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-track">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${(item.value / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

export const topicItems = (b: Brand) => b.topTopics.map((t) => ({ key: t.topic, label: t.topic, value: t.mentions }));
export const sourceItems = (b: Brand) => b.sources.map((s) => ({ key: s.source, label: sourceLabel(s.source), value: s.mentions, source: true }));

export function ComparisonView({ data, onReset }: { data: Comparison; onReset: () => void }) {
  const brands = useMemo(() => orderedBrands(data), [data]);
  if (data.totalMentions === 0) {
    return (
      <div className="depth-card rounded-lg">
        <EmptyState
          compact
          title="Nothing to compare yet"
          description={`No mentions were found for the last ${plural(data.days, 'day')}${data.source ? ` on ${sourceLabel(data.source)}` : ''}. Try a wider period or collect competitor mentions.`}
          action={
            <Button variant="secondary" onClick={onReset}>
              Show 90 days, all sources
            </Button>
          }
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel title="Share of voice" description={`${plural(data.totalMentions, 'mention')} across all brands. Change is against the previous ${plural(data.days, 'day')}.`}>
          <ul className="flex flex-col gap-5">
            {brands.map((b, i) => (
              <li key={b.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <BrandName brand={b} index={i} />
                  <span className="font-display font-semibold text-fg tabular">{formatPercent(b.shareOfVoice, 1)}</span>
                </div>
                <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-track">
                  <span className="block h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, b.shareOfVoice))}%`, background: brandColour(i) }} />
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2 text-label text-fg-muted">
                  <span className="tabular">
                    {plural(b.mentions, 'mention')} · {formatNumber(b.previousMentions)} before
                  </span>
                  <Change value={b.changePercent} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Net sentiment" description="From -100 (all negative) to +100 (all positive).">
          <ul className="flex flex-col gap-5">
            {brands.map((b) => (
              <li key={b.id}>
                <NetSentiment brand={b} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <ComparisonTrend data={data} brands={brands} />
      <Panel title="Topics and sources" description="What each brand is discussed for, and where.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {brands.map((b, i) => (
            <article key={b.id} className="flex min-w-0 flex-col gap-5 rounded-lg bg-subtle p-4">
              <h3 className="min-w-0">
                <BrandName brand={b} index={i} />
              </h3>
              <div className="flex flex-col gap-2">
                <h4 className="eyebrow">Top topics</h4>
                <RankList items={topicItems(b)} empty="No topics in this period." />
              </div>
              <div className="flex flex-col gap-2">
                <h4 className="eyebrow">Sources</h4>
                <RankList items={sourceItems(b)} empty="No sources in this period." />
              </div>
            </article>
          ))}
        </div>
      </Panel>
    </div>
  );
}
