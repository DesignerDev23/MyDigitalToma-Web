'use client';

import { useState } from 'react';
import { sampleMentions } from '../../content/sample';
import { Row, SampleFrame } from './kit';

const words = ['Sahel Harvest', 'Kano', 'delivery', 'pricing', 'farming'];
type Kind = 'track' | 'exclude' | 'off';
const text = (m: (typeof sampleMentions)[number]) => `${m.title} ${m.excerpt} ${m.summary} ${m.topic}`.toLowerCase();

export default function MonitoringSample() {
  const [rules, setRules] = useState<Record<string, Kind>>({ 'Sahel Harvest': 'track', Kano: 'off', delivery: 'off', pricing: 'exclude', farming: 'off' });
  const of = (k: Kind) => words.filter((w) => rules[w] === k);
  const track = of('track');
  const exclude = of('exclude');
  const results = sampleMentions.map((m) => {
    const hit = track.find((w) => text(m).includes(w.toLowerCase()));
    const blocked = exclude.find((w) => text(m).includes(w.toLowerCase()));
    return { m, hit, blocked };
  });
  const kept = results.filter((r) => r.hit && !r.blocked);

  return (
    <SampleFrame
      controls={
        <div>
          <p className="mb-3 font-semibold text-fg">Search words</p>
          <ul className="space-y-3">
            {words.map((w, i) => (
              <li key={w} className="grid grid-cols-[1fr_8rem] items-center gap-3">
                <label htmlFor={`rule-${i}`} className="text-fg">{w}</label>
                <select id={`rule-${i}`} className="field" value={rules[w]} onChange={(e) => setRules({ ...rules, [w]: e.target.value as Kind })}>
                  <option value="track">Track</option>
                  <option value="exclude">Exclude</option>
                  <option value="off">Not used</option>
                </select>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-label text-fg-soft">In the product, a word’s list is fixed when you add it. To move it, delete it and add it again.</p>
        </div>
      }
    >
      <p role="status" className="font-display text-card-title font-semibold text-fg tabular">
        {track.length ? `${kept.length} of ${sampleMentions.length} sample mentions kept` : 'Add at least one Track word to start collecting.'}
      </p>
      <p className="mt-1 text-label text-fg-muted">{track.length} Track {track.length === 1 ? 'word counts' : 'words count'} towards your search-word limit. Exclude words do not.</p>
      <ul className="mt-4 divide-y border-y">
        {results.map(({ m, hit, blocked }) => (
          <li key={m.id}>
            <Row source={m.source} title={m.title} muted={!hit || !!blocked} meta={!hit ? 'No match' : blocked ? `Excluded by “${blocked}”` : `Kept: matches “${hit}”`} />
          </li>
        ))}
      </ul>
    </SampleFrame>
  );
}
