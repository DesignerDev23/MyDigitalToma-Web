'use client';

import { useId, useState, type ComponentType } from 'react';
import type { FeatureSlug } from '../content/features';
import { netSentiment, sampleBrands, sampleMentions, sampleTrend } from '../content/sample';
import { languages, sourceLabel, type SentimentValue } from '../lib/sources';

const toneBg: Record<SentimentValue, string> = {
  positive: 'bg-positive-surface text-positive',
  negative: 'bg-negative-surface text-negative',
  neutral: 'bg-fair-surface text-fair',
  mixed: 'bg-fair-surface text-fair',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function SentimentPill({ value }: { value: SentimentValue }) {
  return <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-label font-medium ${toneBg[value]}`}>{cap(value)}</span>;
}

function Monitoring() {
  const [words, setWords] = useState(['Sahel Harvest', 'millet']);
  const options = ['Sahel Harvest', 'millet', 'Kano'];
  const count = sampleMentions.filter((m) => words.some((w) => `${m.title} ${m.excerpt} ${m.summary}`.toLowerCase().includes(w.toLowerCase()))).length;
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Sample tracked words" className="flex flex-wrap gap-2">
        {options.map((w) => {
          const on = words.includes(w);
          return (
            <button key={w} type="button" className="toggle" aria-pressed={on} onClick={() => setWords(on ? words.filter((x) => x !== w) : [...words, w])}>
              {on ? '✓ ' : '+ '}
              {w}
            </button>
          );
        })}
      </div>
      <p role="status" className="flex items-baseline gap-2 text-fg-soft">
        <span className="font-display text-metric font-semibold text-fg tabular">{count}</span> matching sample mentions
      </p>
    </div>
  );
}

function Analysis() {
  const [index, setIndex] = useState(1);
  const m = sampleMentions[index]!;
  return (
    <div className="space-y-3 rounded-lg border bg-canvas p-4">
      <p className="text-label text-fg-muted">{languages[m.language]} · {m.topic}</p>
      <p lang={m.language} className="min-h-12 font-medium text-fg">
        {m.title}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span aria-live="polite">
          <SentimentPill value={m.sentiment} />
        </span>
        <button type="button" className="toggle" onClick={() => setIndex((index + 1) % sampleMentions.length)}>
          Next mention
        </button>
      </div>
    </div>
  );
}

function Alerts() {
  const id = useId();
  const [threshold, setThreshold] = useState(6);
  const recent = 7;
  const previous = 3;
  const fires = recent >= threshold && recent > previous;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="flex justify-between text-label font-medium text-fg">
        Spike threshold <span className="tabular">{threshold}</span>
      </label>
      <input id={id} type="range" className="range" min={1} max={12} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-track">
        <div className={`h-full bar-fill ${fires ? 'bg-negative' : 'bg-accent'}`} style={{ transform: `scaleX(${Math.min(1, recent / threshold)})` }} />
      </div>
      <p role="status" className="flex items-center gap-2 text-label text-fg-soft">
        <span aria-hidden="true" className={`size-2 rounded-full ${fires ? 'bg-signal' : 'bg-border-strong'}`} />
        {recent} negative mentions today: {fires ? 'alert fires' : 'no alert'}
      </p>
    </div>
  );
}

function Competitors() {
  const [mode, setMode] = useState<'share' | 'net'>('share');
  const total = sampleBrands.reduce((s, b) => s + b.mentions, 0);
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Comparison measure" className="flex flex-wrap gap-2">
        <button type="button" className="toggle" aria-pressed={mode === 'share'} onClick={() => setMode('share')}>Share of voice</button>
        <button type="button" className="toggle" aria-pressed={mode === 'net'} onClick={() => setMode('net')}>Net sentiment</button>
      </div>
      <ul className="space-y-2">
        {sampleBrands.map((b, i) => {
          const value = mode === 'share' ? Math.round((b.mentions / total) * 100) : netSentiment(b);
          return (
            <li key={b.id}>
              <p className="flex justify-between gap-2 text-label text-fg">
                <span className="truncate">{b.name}</span>
                <span className="font-semibold tabular">{mode === 'share' ? `${value}%` : `${value > 0 ? '+' : ''}${value}`}</span>
              </p>
              <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-track">
                <div className="bar-fill h-full rounded-full" style={{ background: `var(--chart-${[1, 5, 6][i]})`, transform: `scaleX(${Math.max(0, value) / (mode === 'share' ? 60 : 100)})` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SmartSearch() {
  const sites = ['facebook', 'instagram', 'tiktok'];
  const [site, setSite] = useState('tiktok');
  const found = sampleMentions.find((m) => m.source === site)!;
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Sample search site" className="flex flex-wrap gap-2">
        {sites.map((s) => (
          <button key={s} type="button" className="toggle" aria-pressed={site === s} onClick={() => setSite(s)}>
            {sourceLabel(s)}
          </button>
        ))}
      </div>
      <div key={site} className="rise-in rounded-lg border bg-canvas p-3">
        <p className="text-label text-fg-muted">Found by search</p>
        <p lang={found.language} className="text-fg">{found.title}</p>
      </div>
    </div>
  );
}

function Briefings() {
  const [days, setDays] = useState(7);
  const count = days === 30 ? 412 : sampleTrend.slice(-days).reduce((s, d) => s + d.value, 0);
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Briefing period" className="flex flex-wrap gap-2">
        {[1, 7, 30].map((d) => (
          <button key={d} type="button" className="toggle" aria-pressed={days === d} onClick={() => setDays(d)}>
            {d} {d === 1 ? 'day' : 'days'}
          </button>
        ))}
      </div>
      <p key={days} aria-live="polite" className="rise-in rounded-lg border-l-2 border-accent bg-canvas p-3 text-fg-body">
        Over the last {days === 1 ? 'day' : `${days} days`}, coverage totalled <strong className="text-fg tabular">{count}</strong> mentions
        {days === 1 ? ', mostly about the Kano opening.' : days === 7 ? ', led by expansion news.' : ', with pricing drawing more comment.'}
      </p>
    </div>
  );
}

function Reports() {
  const [format, setFormat] = useState('PDF');
  const detail: Record<string, string> = { PDF: 'Monthly summary report', CSV: 'Up to 5,000 rows, plain text', XLSX: 'Up to 5,000 rows in a workbook' };
  return (
    <div className="space-y-3">
      <div role="group" aria-label="File format" className="flex flex-wrap gap-2">
        {Object.keys(detail).map((f) => (
          <button key={f} type="button" className="toggle" aria-pressed={format === f} onClick={() => setFormat(f)}>
            {f}
          </button>
        ))}
      </div>
      <div key={format} className="rise-in flex items-center gap-3 rounded-lg border bg-canvas p-3" aria-live="polite">
        <span aria-hidden="true" className="grid h-11 w-12 shrink-0 place-items-center rounded-sm bg-signal font-mono text-label font-semibold text-on-signal">{format.slice(0, 4)}</span>
        <span className="min-w-0 text-fg">
          <span className="block font-medium">{format === 'PDF' ? 'december-report.pdf' : `mentions.${format.toLowerCase()}`}</span>
          <span className="block text-label text-fg-soft">{detail[format]}</span>
        </span>
      </div>
    </div>
  );
}

const visuals: Record<FeatureSlug, ComponentType> = {
  monitoring: Monitoring,
  'ai-analysis': Analysis,
  alerts: Alerts,
  competitors: Competitors,
  'smart-search': SmartSearch,
  briefings: Briefings,
  reports: Reports,
};

export function BentoVisual({ slug }: { slug: FeatureSlug }) {
  const Visual = visuals[slug];
  return <Visual />;
}
