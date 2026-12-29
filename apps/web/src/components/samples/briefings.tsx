'use client';

import { useState } from 'react';
import { buttonClass } from '../button-class';
import { labelClass, SampleFrame } from './kit';

function body(days: number) {
  if (days <= 2) return ['Coverage centred on the opening of the Kano store, with local outlets describing the new buying point for cooperatives.', 'A small number of social posts repeated the news without further comment.'];
  if (days <= 10) return ['Expansion was the leading topic after the Kano store opened and local writers highlighted new jobs.', 'Complaints about late deliveries in Ibadan appeared on Facebook and drew replies asking for clearer updates.', 'Retail-focused coverage of wholesale prices was mixed.'];
  if (days <= 20) return ['Pricing overtook expansion as the most discussed topic. Shop owners praised packaging but questioned margins.', 'Delivery complaints remained steady, while a video explainer of the price list circulated on YouTube.'];
  return ['Over the period, coverage moved from the Kano opening through service complaints and into a broader discussion of pricing.', 'Positive posts about product quality were frequent in Yoruba and Hausa, while concerns about cost appeared most in Pidgin and English.', 'The farming partnership received brief, neutral coverage.'];
}

export default function BriefingsSample() {
  const [days, setDays] = useState(7);
  const [made, setMade] = useState(7);
  const [used, setUsed] = useState(1);
  return (
    <SampleFrame
      controls={
        <>
          <div>
            <label htmlFor="br-days" className={labelClass}>Period</label>
            <p className="font-display text-metric font-semibold text-fg tabular" aria-hidden="true">{days} <span className="text-lead text-fg-soft">{days === 1 ? 'day' : 'days'}</span></p>
            <input id="br-days" type="range" className="range" min={1} max={30} value={days} aria-valuetext={`${days} ${days === 1 ? 'day' : 'days'}`} onChange={(e) => setDays(Number(e.target.value))} />
            <div className="flex justify-between text-label text-fg-muted" aria-hidden="true"><span>1</span><span>30</span></div>
          </div>
          <button type="button" className={buttonClass('primary', false, 'w-full')} onClick={() => { setMade(days); setUsed((u) => u + 1); }}>Generate briefing</button>
          <p className="text-label text-fg-soft tabular">Sample credits used: {used}</p>
        </>
      }
    >
      <article key={used} className="rise-in max-w-2xl" aria-live="polite">
        <p className="ledger uppercase">Generated on demand · last {made === 1 ? 'day' : `${made} days`}</p>
        <h3 className="mt-3 text-section">Sahel Harvest briefing</h3>
        <div className="mt-5 space-y-4 text-lead text-fg-body">
          {body(made).map((p) => <p key={p}>{p}</p>)}
        </div>
        <p className="mt-6 border-t pt-4 text-label text-fg-muted">AI-written briefings can be wrong.</p>
      </article>
    </SampleFrame>
  );
}
