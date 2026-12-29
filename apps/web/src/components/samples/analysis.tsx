'use client';

import { useState } from 'react';
import { sampleMentions } from '../../content/sample';
import { languages, sentimentValues, sourceLabel, type LanguageCode, type SentimentValue } from '../../lib/sources';
import { buttonClass } from '../button-class';
import { cap, labelClass, SampleFrame, SentimentPill } from './kit';

interface Fix {
  sentiment: SentimentValue;
  language: LanguageCode | 'other';
  relevant: boolean;
}

const Corrected = () => <span className="ml-2 rounded-full border border-dashed border-border-strong px-2 py-0.5 text-label text-fg-soft">Manually corrected</span>;

export default function AnalysisSample() {
  const [id, setId] = useState('5');
  const [fixes, setFixes] = useState<Record<string, Fix>>({});
  const m = sampleMentions.find((x) => x.id === id)!;
  const base: Fix = { sentiment: m.sentiment, language: m.language, relevant: m.relevant };
  const fix = fixes[id] ?? base;
  const set = (next: Partial<Fix>) => setFixes({ ...fixes, [id]: { ...fix, ...next } });
  const changed = (k: keyof Fix) => fix[k] !== base[k];

  return (
    <SampleFrame
      controls={
        <>
          <div>
            <label htmlFor="an-mention" className={labelClass}>Mention</label>
            <select id="an-mention" className="field" value={id} onChange={(e) => setId(e.target.value)}>
              {sampleMentions.map((x) => (
                <option key={x.id} value={x.id}>{x.title}</option>
              ))}
            </select>
          </div>
          <fieldset>
            <legend className={labelClass}>Correct sentiment</legend>
            <div className="grid grid-cols-2 gap-2">
              {sentimentValues.map((s) => (
                <button key={s} type="button" className="toggle justify-center" aria-pressed={fix.sentiment === s} onClick={() => set({ sentiment: s })}>{cap(s)}</button>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="an-lang" className={labelClass}>Correct language</label>
            <select id="an-lang" className="field" value={fix.language} onChange={(e) => set({ language: e.target.value as Fix['language'] })}>
              {Object.entries(languages).map(([c, l]) => (
                <option key={c} value={c}>{l}</option>
              ))}
              <option value="other">Other</option>
            </select>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-fg">
            <input type="checkbox" className="size-5 accent-accent" checked={fix.relevant} onChange={(e) => set({ relevant: e.target.checked })} />
            Relevant to our brand
          </label>
          <button type="button" className={buttonClass('secondary')} disabled={!(['sentiment', 'language', 'relevant'] as const).some(changed)} onClick={() => setFixes({ ...fixes, [id]: base })}>Undo corrections</button>
        </>
      }
    >
      <p className="ledger uppercase">{sourceLabel(m.source)}</p>
      <h3 lang={m.language} className="mt-2 text-section">{m.title}</h3>
      <p lang={m.language} className="mt-3 border-l-2 border-border-strong pl-4 text-fg-soft">{m.excerpt}</p>
      <dl className="mt-6 grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2" aria-live="polite">
        <div className="bg-card p-4">
          <dt className="text-label text-fg-muted">Sentiment</dt>
          <dd className="mt-2 flex flex-wrap items-center gap-y-2"><SentimentPill value={fix.sentiment} />{changed('sentiment') && <Corrected />}</dd>
        </div>
        <div className="bg-card p-4">
          <dt className="text-label text-fg-muted">Language</dt>
          <dd className="mt-1 text-fg">{fix.language === 'other' ? 'Other' : languages[fix.language]}{changed('language') && <Corrected />}</dd>
        </div>
        <div className="bg-card p-4">
          <dt className="text-label text-fg-muted">Relevance</dt>
          <dd className="mt-1 text-fg">{fix.relevant ? 'Relevant' : 'Not relevant'}{changed('relevant') && <Corrected />}</dd>
        </div>
        <div className="bg-card p-4">
          <dt className="text-label text-fg-muted">Topic</dt>
          <dd className="mt-1 text-fg">{m.topic}</dd>
        </div>
        <div className="bg-card p-4 sm:col-span-2">
          <dt className="text-label text-fg-muted">Summary</dt>
          <dd className="mt-1 text-fg">{m.summary}</dd>
        </div>
        <div className="bg-card p-4 sm:col-span-2">
          <dt className="text-label text-fg-muted">Entities</dt>
          <dd className="mt-1 text-fg">{m.entities.join(', ')}</dd>
        </div>
      </dl>
    </SampleFrame>
  );
}
