'use client';

import { useState } from 'react';
import { sampleMentions } from '../../content/sample';
import { SiteIcon } from '../icons';
import { labelClass, Row, SampleFrame } from './kit';

type Kind = 'watched_word' | 'negative_spike';

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-fg">
      <input type="checkbox" className="size-5 accent-accent" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export default function AlertsSample() {
  const [kind, setKind] = useState<Kind>('watched_word');
  const [phrase, setPhrase] = useState('Kano');
  const [threshold, setThreshold] = useState(5);
  const [recent, setRecent] = useState(8);
  const [previous, setPrevious] = useState(3);
  const [email, setEmail] = useState(true);
  const [inApp, setInApp] = useState(true);

  const delivery = [inApp && 'in-app', email && 'email to owners and admins'].filter(Boolean).join(' and ') || 'no delivery channel selected';
  const query = phrase.trim().toLowerCase();
  const hits = query.length >= 2 ? sampleMentions.filter((m) => `${m.title} ${m.excerpt}`.toLowerCase().includes(query)) : [];
  const spike = recent >= threshold && recent > previous;

  const slider = (id: string, label: string, value: number, set: (n: number) => void, min = 0) => (
    <div>
      <label htmlFor={id} className="mb-1 flex justify-between text-label font-semibold text-fg">
        {label} <span className="tabular">{value}</span>
      </label>
      <input id={id} type="range" className="range" min={min} max={20} value={value} onChange={(e) => set(Number(e.target.value))} />
    </div>
  );

  return (
    <SampleFrame
      controls={
        <>
          <div role="group" aria-label="Alert type" className="flex flex-wrap gap-2">
            <button type="button" className="toggle" aria-pressed={kind === 'watched_word'} onClick={() => setKind('watched_word')}>Watched word</button>
            <button type="button" className="toggle" aria-pressed={kind === 'negative_spike'} onClick={() => setKind('negative_spike')}>Negative spike</button>
          </div>
          {kind === 'watched_word' ? (
            <div>
              <label htmlFor="al-phrase" className={labelClass}>Phrase to watch</label>
              <input id="al-phrase" className="field" value={phrase} maxLength={80} onChange={(e) => setPhrase(e.target.value)} />
              <p className="mt-2 text-label text-fg-soft">Try “Kano”, “prices” or “delivery”.</p>
            </div>
          ) : (
            <>
              {slider('al-t', 'Threshold', threshold, setThreshold, 1)}
              {slider('al-r', 'Negative, last 24 hours', recent, setRecent)}
              {slider('al-p', 'Negative, previous 24 hours', previous, setPrevious)}
            </>
          )}
          <fieldset>
            <legend className={labelClass}>Delivery</legend>
            <Check label="In-app notification" checked={inApp} onChange={setInApp} />
            <Check label="Email to owners and admins" checked={email} onChange={setEmail} />
          </fieldset>
        </>
      }
    >
      {kind === 'watched_word' ? (
        <div>
          <p role="status" className="font-display text-card-title font-semibold text-fg">
            {query.length < 2 ? 'Enter a phrase of at least two characters.' : `${hits.length} ${hits.length === 1 ? 'alert' : 'alerts'} would fire.`}
          </p>
          <p className="mt-1 text-fg-soft">One alert per matching mention from the last two days. Delivery: {delivery}.</p>
          {hits.length > 0 ? (
            <ul className="mt-4 divide-y border-y">
              {hits.map((m) => <li key={m.id}><Row source={m.source} title={m.title} sentiment={m.sentiment} /></li>)}
            </ul>
          ) : (
            <p className="mt-6 rounded-lg bg-subtle p-6 text-fg-soft">None of the sample mentions contain that phrase.</p>
          )}
        </div>
      ) : (
        <div>
          <div role="status" className={`flex items-start gap-4 rounded-lg border p-5 ${spike ? 'border-negative bg-negative-surface' : 'bg-subtle'}`}>
            <SiteIcon name="alerts" className={spike ? 'text-negative' : 'text-fg-soft'} />
            <div>
              <p className="font-display text-card-title font-semibold text-fg">{spike ? 'Spike alert would fire' : 'No spike alert'}</p>
              <p className="mt-1 text-fg-body">
                {spike ? `Delivery: ${delivery}. Fires at most once a day.` : recent < threshold ? `Negative mentions are below the threshold of ${threshold}.` : 'Negative mentions did not rise above the previous 24 hours.'}
              </p>
            </div>
          </div>
          <div className="relative mt-8 flex h-56 items-end justify-center gap-10 border-b">
            <div aria-hidden="true" className="absolute inset-x-0 border-t-2 border-dashed border-signal" style={{ bottom: `${(threshold / 20) * 100}%` }}>
              <span className="absolute right-0 bottom-1 rounded-sm bg-card px-1 text-label text-fg">Threshold {threshold}</span>
            </div>
            {([['Previous 24h', previous], ['Last 24h', recent]] as const).map(([label, v], i) => (
              <div key={label} className="relative h-full w-24">
                <span className="absolute inset-0 origin-bottom rounded-t-md transition-transform duration-300" style={{ background: i ? 'var(--negative)' : 'var(--chart-5)', transform: `scaleY(${v / 20})` }} />
                <span className="sr-only">{label}: {v}</span>
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="mt-2 flex justify-center gap-10 text-center text-label text-fg-soft">
            <span className="w-24">Previous: {previous}</span>
            <span className="w-24">Last: {recent}</span>
          </div>
        </div>
      )}
    </SampleFrame>
  );
}
