import { InkPanel } from '@mdt/ui';
import { Magnetic, Reveal } from '@mdt/ui/motion';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Faq } from '../content/faq';
import { faqLd } from '../lib/seo';
import { SignupLink } from './app-links';
import { buttonClass } from './button-class';
import { SiteIcon } from './icons';
import { JsonLd } from './json-ld';

export function Eyebrow({ children, live }: { children: ReactNode; live?: boolean }) {
  return (
    <p className="eyebrow flex items-center gap-2">
      <span className="signal-dot" data-live={live || undefined} aria-hidden="true" />
      {children}
    </p>
  );
}

export function SectionHead({ eyebrow, title, lead, id, aside }: { eyebrow: string; title: string; lead?: ReactNode; id?: string; aside?: ReactNode }) {
  return (
    <div className="grid12 mb-12 items-end gap-y-5">
      <div className="space-y-4 lg:col-span-7">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 id={id} className="text-title tracking-tight lg:text-display">
          {title}
        </h2>
      </div>
      {(lead || aside) && (
        <div className="space-y-4 lg:col-span-5 lg:col-start-8">
          {lead && <p className="text-lead text-fg-soft">{lead}</p>}
          {aside}
        </div>
      )}
    </div>
  );
}

export function PageHero({ eyebrow, title, lead, crumbs, children }: { eyebrow: string; title: string; lead: ReactNode; crumbs?: Array<[string, string]>; children?: ReactNode }) {
  return (
    <div className="relative -mt-20 overflow-hidden border-b border-border-warm pt-36 pb-16 lg:pt-44 lg:pb-24">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-56 hidden size-160 rounded-full border md:block" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-16 -right-32 hidden size-112 rounded-full border border-dashed md:block">
        <span className="signal-dot absolute top-[14%] left-[14%] size-3" />
      </div>
      <div className="page-container relative">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex flex-wrap items-center gap-2 text-label text-fg-muted">
              {crumbs.map(([href, label]) => (
                <li key={href} className="flex items-center gap-2">
                  <Link href={href} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-fg hover:underline">
                    {label}
                  </Link>
                  <span aria-hidden="true">/</span>
                </li>
              ))}
              <li aria-current="page" className="text-fg-soft">
                {eyebrow}
              </li>
            </ol>
          </nav>
        )}
        <div className="grid12 items-end gap-y-6">
          <div className="space-y-5 lg:col-span-8">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1 className="text-display font-bold tracking-tight lg:text-hero">{title}</h1>
          </div>
          <div className="space-y-6 lg:col-span-4">
            <p className="text-lead text-fg-soft">{lead}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ArrowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex min-h-11 items-center gap-2 font-medium text-accent-text underline-offset-4 hover:underline">
      {children}
      <SiteIcon name="arrow" size={16} className="transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

export function FaqList({ faqs, structured = true }: { faqs: Faq[]; structured?: boolean }) {
  return (
    <div className="divide-y border-y">
      {structured && <JsonLd data={faqLd(faqs)} />}
      {faqs.map((f) => (
        <details key={f.q} className="faq group">
          <summary className="flex min-h-16 items-center justify-between gap-6 py-4 font-display text-card-title font-semibold text-fg">
            {f.q}
            <span aria-hidden="true" className="faq-mark grid size-8 shrink-0 place-items-center rounded-full border text-lead font-normal">
              +
            </span>
          </summary>
          <p className="max-w-2xl pb-6 text-lead text-fg-soft">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function ClosingCta({ src, title = 'Start your record today.', body = 'Create a workspace, add your first search words and run your first search for mentions.' }: { src: string; title?: string; body?: string }) {
  return (
    <section aria-labelledby={`cta-${src}`} className="page-container pt-8 pb-20">
      <Reveal>
        <InkPanel fade="left" className="rounded-xl px-6 py-14 sm:px-12 lg:px-16 lg:py-20">
          <div className="max-w-2xl space-y-6">
            <Eyebrow live>Get started</Eyebrow>
            <h2 id={`cta-${src}`} className="text-display font-bold tracking-tight">
              {title}
            </h2>
            <p className="max-w-xl text-lead text-fg-soft">{body}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Magnetic>
                <SignupLink src={src} large />
              </Magnetic>
              <Link href={src.startsWith('pricing') ? '/how-it-works' : '/pricing'} className={buttonClass('secondary', true)}>
                {src.startsWith('pricing') ? 'How it works' : 'See pricing'}
              </Link>
            </div>
          </div>
        </InkPanel>
      </Reveal>
    </section>
  );
}
