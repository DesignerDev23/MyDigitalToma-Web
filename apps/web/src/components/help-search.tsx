'use client';

import Link from 'next/link';
import { useId, useState, type ReactNode } from 'react';
import { searchHelp } from '../content/help';
import { SiteIcon } from './icons';

export function HelpSearch({ children }: { children: ReactNode }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const active = query.trim().length > 0;
  const results = searchHelp(query);
  return (
    <div className="space-y-10">
      <div role="search" className="max-w-2xl">
        <label htmlFor={id} className="mb-2 block font-semibold text-fg">Search help</label>
        <div className="relative">
          <SiteIcon name="search" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-fg-muted" />
          <input id={id} type="search" className="field min-h-14 pl-12 text-lead shadow-card" placeholder="Try “exclude”, “TikTok” or “receipt”" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <p role="status" className="mt-2 min-h-6 text-label text-fg-muted">
          {active ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : ''}
        </p>
      </div>
      {active ? (
        results.length ? (
          <ul className="depth-card divide-y overflow-hidden rounded-xl">
            {results.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="flex min-h-16 items-center justify-between gap-4 px-5 py-3 hover:bg-hover">
                  <span>
                    <span className="block font-medium text-fg">{r.title}</span>
                    <span className="block text-label text-fg-muted">{r.context}</span>
                  </span>
                  <SiteIcon name="arrow" size={18} className="text-accent-text" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="depth-card rounded-xl p-8">
            <p className="font-display font-semibold text-fg">No guides match “{query.trim()}”</p>
            <p className="mt-1 text-fg-soft">Try a shorter word, or <Link href="/contact" className="link">contact support</Link>.</p>
          </div>
        )
      ) : (
        children
      )}
    </div>
  );
}
