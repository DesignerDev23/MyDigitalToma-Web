'use client';

import Link from 'next/link';
import { useId, useState, type ReactNode } from 'react';
import type { Solution } from '../content/solutions';
import { SiteIcon, Tile } from './icons';
import { TabList, TabPanel } from './tabs';

export function UseCases({ items, badge }: { items: Array<Pick<Solution, 'slug' | 'name' | 'headline' | 'lead' | 'scenario'> & { steps: string[] }>; badge: ReactNode }) {
  const id = useId();
  const [value, setValue] = useState(items[0]!.slug);
  return (
    <div>
      <TabList label="Use cases" tabs={items.map((i) => ({ value: i.slug, label: i.name }))} value={value} onChange={setValue} idBase={id} className="flex flex-wrap gap-2" />
      {items.map((item) => (
        <TabPanel key={item.slug} idBase={id} value={item.slug} active={item.slug === value} className="mt-8">
          <div className="rise-in grid12 gap-y-8">
            <div className="space-y-4 lg:col-span-5">
              <Tile name={item.slug} />
              <h3 className="text-title tracking-tight">{item.headline}</h3>
              <p className="text-lead text-fg-soft">{item.lead}</p>
              <Link href={`/solutions/${item.slug}`} className="inline-flex min-h-11 items-center gap-2 font-medium text-accent-text underline-offset-4 hover:underline">
                See the workflow for {item.name === 'NGOs' ? 'NGOs' : item.name.toLowerCase()} <SiteIcon name="arrow" size={16} />
              </Link>
            </div>
            <div className="depth-card rounded-xl p-6 sm:p-8 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-display font-semibold text-fg">{item.scenario}</p>
                {badge}
              </div>
              <ol className="mt-6 divide-y border-t">
                {item.steps.map((step, i) => (
                  <li key={step} className="flex items-center gap-4 py-3">
                    <span className="ledger w-6">0{i + 1}</span>
                    <span className="text-fg">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </TabPanel>
      ))}
    </div>
  );
}
