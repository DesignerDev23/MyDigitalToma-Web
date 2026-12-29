'use client';

import { useId, useState, type ReactNode } from 'react';
import { languageSamples } from '../content/sample';
import { languages, type LanguageCode } from '../lib/sources';
import { SentimentPill } from './bento-visuals';
import { TabList, TabPanel } from './tabs';

export function LanguageShowcase({ badge }: { badge: ReactNode }) {
  const id = useId();
  const [code, setCode] = useState<LanguageCode>('yo');
  const tabs = languageSamples.map((l) => ({ value: l.code, label: languages[l.code] }));
  return (
    <div className="grid12 gap-y-6">
      <TabList
        label="Sample languages"
        tabs={tabs}
        value={code}
        onChange={setCode}
        idBase={id}
        vertical
        className="flex flex-wrap gap-2 lg:col-span-4 lg:flex-col lg:flex-nowrap"
        tabClassName="flex min-h-12 items-center justify-between gap-6 rounded-md border px-4 py-2 text-left font-display font-semibold text-fg-soft hover:bg-hover aria-selected:border-accent aria-selected:bg-tint aria-selected:text-fg lg:min-h-16 lg:text-card-title"
        render={(tab, selected) => (
          <>
            <span>{tab.label}</span>
            {selected ? <span aria-hidden="true" className="signal-dot" data-live="true" /> : <span aria-hidden="true" className="ledger max-lg:hidden">{tab.value}</span>}
          </>
        )}
      />
      <div className="lg:col-span-8">
        {languageSamples.map((l) => (
          <TabPanel key={l.code} idBase={id} value={l.code} active={l.code === code} className="h-full rounded-xl">
            <figure data-theme="dark" className="rise-in m-0 flex h-full flex-col justify-between gap-8 rounded-xl border bg-canvas p-6 sm:p-10">
              <div className="flex items-center justify-between gap-3">
                <p className="ledger uppercase">{l.native}</p>
                {badge}
              </div>
              <blockquote lang={l.code} className="font-display text-section font-semibold tracking-tight text-fg sm:text-title">
                “{l.line}”
              </blockquote>
              <figcaption className="space-y-4 border-t pt-6">
                {l.code !== 'en' && (
                  <p className="text-fg-soft">
                    <span className="text-fg-muted">In English: </span>
                    {l.meaning}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 text-label text-fg-soft">
                  <SentimentPill value={l.sentiment} />
                  <span>Topic: {l.topic}</span>
                  <span>Language: {languages[l.code]}</span>
                </div>
              </figcaption>
            </figure>
          </TabPanel>
        ))}
      </div>
    </div>
  );
}
