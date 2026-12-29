'use client';

import { useEffect, useState } from 'react';
import { sampleMentions, type SampleMention } from '../../content/sample';
import { sourceLabel } from '../../lib/sources';
import { buttonClass } from '../button-class';
import { labelClass, Row, SampleFrame } from './kit';

const sites = ['facebook', 'instagram', 'tiktok'];
const pool = sampleMentions.filter((m) => sites.includes(m.source));

export default function SmartSearchSample() {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string[]>(sites);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ query: string; sites: string[]; found: SampleMention[] } | null>(null);
  const [used, setUsed] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      const q = query.trim();
      const found = pool.filter((m) => chosen.includes(m.source) && (!q || `${m.title} ${m.excerpt} ${m.summary} ${m.topic}`.toLowerCase().includes(q.toLowerCase())));
      setResult({ query: q || 'your tracked words', sites: chosen, found });
      setUsed((u) => u + 1);
      setRunning(false);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [running, query, chosen]);

  const toggle = (s: string) => setChosen((c) => (c.includes(s) ? c.filter((x) => x !== s) : [...c, s]));

  return (
    <SampleFrame
      controls={
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (chosen.length && (query.trim() === '' || query.trim().length >= 2)) setRunning(true);
          }}
        >
          <div>
            <label htmlFor="ss-q" className={labelClass}>Search (optional)</label>
            <input id="ss-q" className="field" placeholder="e.g. Sahel Harvest" value={query} maxLength={200} disabled={running} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div>
            <p id="ss-sites" className={labelClass}>Sites</p>
            <div role="group" aria-labelledby="ss-sites" className="flex flex-wrap gap-2">
              {sites.map((s) => (
                <button key={s} type="button" className="toggle" disabled={running} aria-pressed={chosen.includes(s)} onClick={() => toggle(s)}>{sourceLabel(s)}</button>
              ))}
            </div>
          </div>
          <button type="submit" className={buttonClass('primary', false, 'w-full')} disabled={running || !chosen.length || query.trim().length === 1}>
            Search for mentions
          </button>
          <p className="text-label text-fg-soft tabular">Sample credits used: {used}. Each search uses one credit.</p>
        </form>
      }
    >
      <div aria-live="polite" aria-busy={running}>
        {running ? (
          <div className="space-y-3 py-10">
            <div className="indeterminate h-1.5 rounded-full" aria-hidden="true" />
            <p className="text-fg-soft">Searching sample posts…</p>
          </div>
        ) : result ? (
          <div className="rise-in">
            <p className="font-display text-card-title font-semibold text-fg">{result.found.length} {result.found.length === 1 ? 'mention' : 'mentions'} saved</p>
            <p className="mt-1 text-fg-soft">Search: {result.query} on {result.sites.map(sourceLabel).join(', ')}</p>
            {result.found.length ? (
              <ul className="mt-4 divide-y border-y">
                {result.found.map((m) => <li key={m.id}><Row source={m.source} title={m.title} sentiment={m.sentiment} meta="Found by search" /></li>)}
              </ul>
            ) : (
              <p className="mt-6 rounded-lg bg-subtle p-6 text-fg-soft">No sample posts matched. Try clearing the search.</p>
            )}
          </div>
        ) : (
          <div className="grid min-h-60 place-content-center text-center">
            <span className="signal-dot mx-auto" data-live="true" aria-hidden="true" />
            <p className="mt-4 font-display font-semibold text-fg">No search run yet</p>
            <p className="mt-1 text-fg-soft">Choose sites and start a sample search.</p>
          </div>
        )}
      </div>
    </SampleFrame>
  );
}
