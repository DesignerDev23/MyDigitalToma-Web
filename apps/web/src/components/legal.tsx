import Link from 'next/link';
import type { ReactNode } from 'react';
import { headingId } from '../content/help';
import { mailto, site } from '../lib/config';
import { LegalDetail } from './footer';
import { Eyebrow } from './layout';

export interface LegalSection {
  title: string;
  body: ReactNode;
}

export const Placeholder = ({ children }: { children: string }) => <LegalDetail detail={{ text: `[${children}]`, missing: true }} />;

export function WhoWeAre() {
  return (
    <p>
      MyDigitalToma is operated by <LegalDetail detail={site.legal.name} />, of <LegalDetail detail={site.legal.address} /> (registration number{' '}
      <LegalDetail detail={site.legal.registration} />). Contact us at <a href={mailto()}>{site.supportEmail}</a>.
    </p>
  );
}

export function LegalPage({ title, intro, sections, current }: { title: string; intro: string; sections: LegalSection[]; current: string }) {
  return (
    <div className="page-container py-12 lg:py-20">
      <header className="max-w-3xl space-y-5">
        <Eyebrow>Legal</Eyebrow>
        <h1 className="text-display font-bold tracking-tight">{title}</h1>
        <p className="text-lead text-fg-soft">{intro}</p>
        <div role="note" className="rounded-lg border border-warning/40 bg-warning-surface p-4">
          <p className="font-display font-semibold text-fg">Requires legal review</p>
          <p className="mt-1 text-fg-body">This is a draft prepared with the Nigeria Data Protection Act 2023 in mind. It has not been reviewed by a lawyer and is not final.</p>
        </div>
      </header>
      <div className="grid12 mt-12 gap-y-8">
        <nav aria-label="Contents" className="lg:col-span-3">
          <div className="lg:sticky lg:top-28">
            <p className="eyebrow mb-2">Contents</p>
            <ol>
              {sections.map((s, i) => (
                <li key={s.title}>
                  <a href={`#${headingId(s.title)}`} className="flex min-h-11 items-center gap-2 text-label text-fg-soft hover:text-fg hover:underline">
                    <span className="ledger">{i + 1}.</span> {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>
        <article className="depth-card min-w-0 rounded-xl p-5 sm:p-10 lg:col-span-9">
          <div className="prose-record">
            <p>Last updated: <Placeholder>Date</Placeholder></p>
            {sections.map((s) => (
              <section key={s.title} className="space-y-4 pt-4">
                <h2 id={headingId(s.title)} className="mt-0!">{s.title}</h2>
                <div className="space-y-4">{s.body}</div>
              </section>
            ))}
          </div>
          <ul className="mt-12 flex flex-wrap gap-x-6 border-t pt-6">
            {[['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/cookies', 'Cookies']].filter(([h]) => h !== current).map(([h, l]) => (
              <li key={h}><Link href={h!} className="link inline-flex min-h-11 items-center">{l}</Link></li>
            ))}
          </ul>
        </article>
      </div>
    </div>
  );
}
