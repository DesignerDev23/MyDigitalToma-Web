'use client';

import { Badge, Button, Drawer, MentionCard, SampleBadge, SentimentChip } from '@mdt/ui';
import { useRef, useState } from 'react';
import { sampleMentions, type SampleMention } from '../content/sample';
import { track } from '../lib/analytics';
import { languages, sentimentValues, sourceLabel, type SentimentValue } from '../lib/sources';

const demoSources = [...new Set(sampleMentions.map((m) => m.source))];
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function MentionDetail({ mention }: { mention: SampleMention }) {
  const rows: Array<[string, string]> = [
    ['Source', sourceLabel(mention.source)],
    ['Author', mention.author],
    ['Topic', mention.topic],
    ['Language', languages[mention.language]],
    ['Relevance', mention.relevant ? 'Relevant' : 'Not relevant'],
    ['Found', mention.discovery_method === 'smart_search' ? 'Found by search' : mention.discovery_method === 'rss' ? 'RSS feed' : 'Collection'],
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <SentimentChip sentiment={mention.sentiment} />
        <Badge tone="info">{mention.topic}</Badge>
        <SampleBadge />
      </div>
      <div>
        <h3 className="eyebrow font-sans">Summary</h3>
        <p className="mt-2 text-lead text-fg">{mention.summary}</p>
      </div>
      <blockquote lang={mention.language} className="border-l-2 border-signal bg-subtle p-4 text-fg-body">
        {mention.excerpt}
      </blockquote>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-label text-fg-muted">{k}</dt>
            <dd className="font-medium text-fg">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h3 className="eyebrow font-sans">Entities</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {mention.entities.map((e) => (
            <li key={e} className="rounded-full border px-3 py-1 text-label text-fg">
              {e}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-label text-fg-muted">AI analysis can be wrong. In your workspace you can correct these fields.</p>
    </div>
  );
}

export default function MentionsDemo() {
  const [sentiment, setSentiment] = useState<SentimentValue | 'all'>('all');
  const [source, setSource] = useState('all');
  const [open, setOpen] = useState<SampleMention | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const shown = sampleMentions.filter((m) => (sentiment === 'all' || m.sentiment === sentiment) && (source === 'all' || m.source === source));
  const reset = () => {
    setSentiment('all');
    setSource('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div role="group" aria-labelledby="demo-sentiment">
          <p id="demo-sentiment" className="mb-2 text-label font-semibold text-fg">
            Sentiment
          </p>
          <div className="flex flex-wrap gap-2">
            {(['all', ...sentimentValues] as const).map((s) => (
              <button key={s} type="button" className="toggle" aria-pressed={sentiment === s} onClick={() => setSentiment(s)}>
                {title(s)}
              </button>
            ))}
          </div>
        </div>
        <div className="lg:w-60">
          <label htmlFor="demo-source" className="mb-2 block text-label font-semibold text-fg">
            Source
          </label>
          <select id="demo-source" className="field" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="all">All sources</option>
            {demoSources.map((s) => (
              <option key={s} value={s}>
                {sourceLabel(s)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-fg-soft tabular">
          Showing {shown.length} of {sampleMentions.length} sample mentions
        </p>
        {(sentiment !== 'all' || source !== 'all') && (
          <Button variant="ghost" onClick={reset}>
            Clear filters
          </Button>
        )}
      </div>

      {shown.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((m) => (
            <li key={m.id} className="rise-in">
              <MentionCard
                mention={m}
                onOpen={() => {
                  opener.current = document.activeElement as HTMLElement | null;
                  setOpen(m);
                  track({ name: 'demo_interaction', demo: 'mention-detail' });
                }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="depth-card rounded-lg p-10 text-center">
          <p className="font-display font-semibold text-fg">No sample mentions match</p>
          <p className="mt-1 text-fg-soft">Try another sentiment or source.</p>
        </div>
      )}

      <Drawer open={open !== null} onOpenChange={(o) => {
          if (o) return;
          setOpen(null);
          window.setTimeout(() => opener.current?.focus(), 350);
        }} title={open?.title ?? 'Mention'} description="Sample mention detail">
        {open && <MentionDetail mention={open} />}
      </Drawer>
    </div>
  );
}
