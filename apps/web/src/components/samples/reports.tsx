'use client';

import { useState } from 'react';
import { sampleMentions, sampleTrend } from '../../content/sample';
import { languages, sentimentValues, sourceLabel, type SentimentValue } from '../../lib/sources';
import { LazyDonutChart } from '../lazy-charts';
import { cap, labelClass, SampleFrame, SentimentPill } from './kit';

const colour: Record<SentimentValue, string> = { positive: 'var(--positive)', negative: 'var(--negative)', neutral: 'var(--fair)', mixed: 'var(--chart-5)' };
const options = [...new Set(sampleMentions.map((m) => m.source))];

export default function ReportsSample() {
  const [format, setFormat] = useState<'xlsx' | 'csv' | 'pdf'>('xlsx');
  const [sentiment, setSentiment] = useState('all');
  const [source, setSource] = useState('all');
  const [q, setQ] = useState('');
  const rows = sampleMentions.filter(
    (m) =>
      (sentiment === 'all' || m.sentiment === sentiment) &&
      (source === 'all' || m.source === source) &&
      (!q.trim() || `${m.title} ${m.excerpt}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const pdf = format === 'pdf';

  return (
    <SampleFrame
      controls={
        <>
          <div role="group" aria-label="Output" className="flex flex-wrap gap-2">
            {(['xlsx', 'csv', 'pdf'] as const).map((f) => (
              <button key={f} type="button" className="toggle" aria-pressed={format === f} onClick={() => setFormat(f)}>{f === 'pdf' ? 'PDF report' : f.toUpperCase()}</button>
            ))}
          </div>
          {pdf ? (
            <p className="text-fg-soft">The PDF report summarises one calendar month. Export filters do not apply to it.</p>
          ) : (
            <>
              <div>
                <label htmlFor="rp-s" className={labelClass}>Sentiment</label>
                <select id="rp-s" className="field" value={sentiment} onChange={(e) => setSentiment(e.target.value)}>
                  <option value="all">All</option>
                  {sentimentValues.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="rp-src" className={labelClass}>Source</label>
                <select id="rp-src" className="field" value={source} onChange={(e) => setSource(e.target.value)}>
                  <option value="all">All</option>
                  {options.map((s) => <option key={s} value={s}>{sourceLabel(s)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="rp-q" className={labelClass}>Search</label>
                <input id="rp-q" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Kano" />
              </div>
            </>
          )}
        </>
      }
    >
      {pdf ? (
        <div className="rise-in space-y-5">
          <div className="border-b pb-4">
            <p className="ledger uppercase">Monthly report · December</p>
            <h3 className="mt-2 text-section">Sahel Harvest</h3>
            <p className="mt-1 text-fg-soft tabular">{sampleTrend.reduce((s, d) => s + d.value, 0)} mentions in this sample period</p>
          </div>
          <LazyDonutChart
            title="Sentiment"
            summary="Sample sentiment: 112 positive, 48 negative, 68 neutral, 23 mixed."
            data={[['positive', 112], ['negative', 48], ['neutral', 68], ['mixed', 23]].map(([k, v]) => ({ key: String(k), label: cap(String(k)), value: Number(v), colour: colour[k as SentimentValue] }))}
            height={200}
          />
        </div>
      ) : (
        <div>
          <p role="status" className="font-display text-card-title font-semibold text-fg tabular">mentions.{format}: {rows.length} {rows.length === 1 ? 'row' : 'rows'}</p>
          {rows.length ? (
            <div className="mt-4 overflow-x-auto" role="region" aria-label="Sample export rows" tabIndex={0}>
              <table className="w-full min-w-150 text-left text-label">
                <thead className="bg-subtle text-fg-soft">
                  <tr>
                    {['Source', 'Title', 'Author', 'Sentiment', 'Topic', 'Language'].map((h) => <th key={h} scope="col" className="px-3 py-2">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2 whitespace-nowrap">{sourceLabel(m.source)}</td>
                      <td lang={m.language} className="px-3 py-2 text-fg">{m.title}</td>
                      <td className="px-3 py-2">{m.author}</td>
                      <td className="px-3 py-2"><SentimentPill value={m.sentiment} /></td>
                      <td className="px-3 py-2">{m.topic}</td>
                      <td className="px-3 py-2">{languages[m.language]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-subtle p-6 text-fg-soft">No sample rows match these filters.</p>
          )}
        </div>
      )}
    </SampleFrame>
  );
}
