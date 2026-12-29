import { SampleBadge, SentimentChip } from '@mdt/ui';
import { CountUp, KineticHeadline, LiquidGlass, Magnetic } from '@mdt/ui/motion';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { sampleBrand, sampleMentions, sampleTrend } from '../content/sample';
import { languages, sourceLabel } from '../lib/sources';
import { SignupLink } from './app-links';
import { buttonClass } from './button-class';
import { ParallaxRings } from './hero-motion';
import { SiteIcon } from './icons';
import { Eyebrow } from './layout';

const arrival = (i: number, dx: number, dy: number) => ({ '--i': i, '--dx': `${dx}px`, '--dy': `${dy}px` }) as CSSProperties;

export function MiniTrend({ values, className = '' }: { values: number[]; className?: string }) {
  const max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${38 - (v / max) * 34}`).join(' ');
  const last = 38 - (values[values.length - 1]! / max) * 34;
  return (
    <div aria-hidden="true" className={`relative ${className}`}>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="size-full overflow-visible">
        <polygon points={`0,40 ${pts} 100,40`} fill="var(--chart-1)" fillOpacity="0.12" />
        <polyline points={pts} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="signal-dot absolute right-0 translate-x-1/2 -translate-y-1/2" data-live="true" style={{ top: `${(last / 40) * 100}%` }} />
    </div>
  );
}

export function HomeHero() {
  const feed = [sampleMentions[0]!, sampleMentions[1]!, sampleMentions[3]!];
  return (
    <section aria-label="Introduction" data-theme="dark" data-surface="ink" className="brand-gradient relative isolate -mt-20 overflow-hidden pt-32 pb-20 lg:pt-48 lg:pb-28">
      <div aria-hidden="true" className="pattern-grid pattern-fade-left absolute inset-0 -z-20 max-lg:hidden" />
      <ParallaxRings />
      <div className="page-container">
        <div className="grid12 items-center gap-y-16">
          <div className="lg:col-span-6 xl:pr-6">
            <Eyebrow live>Media monitoring for Nigeria</Eyebrow>
            <KineticHeadline text="Every mention, on record." className="mt-6 text-hero font-bold tracking-tighter" />
            <p className="mt-7 max-w-xl text-lead text-fg-soft">
              MyDigitalToma searches news and social media for your brand, reads the tone and language of each mention, and turns the month into a report you can share.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Magnetic>
                <SignupLink src="home-hero" large />
              </Magnetic>
              <Link href="#demo" className={buttonClass('secondary', true)}>
                Try the sample
              </Link>
            </div>
          </div>

          <div className="relative lg:col-span-6" role="group" aria-label={`Sample product preview for ${sampleBrand}`}>
            <div data-theme="dark" className="depth-raised rounded-xl p-4 shadow-modal sm:p-5 lg:ml-10">
              <div className="flex items-center justify-between gap-3 border-b pb-4 lg:justify-start">
                <div className="min-w-0">
                  <p className="ledger">RECORD / {sampleBrand.toUpperCase()}</p>
                  <p className="mt-1 font-display font-semibold text-fg">Latest mentions</p>
                </div>
                <SampleBadge />
              </div>
              <ol className="mt-4 space-y-3">
                {feed.map((m, i) => (
                  <li key={m.id} className="signal-arrival" style={arrival(i, 120 - i * 90, -60 + i * 30)}>
                    <article className="arrival-card rounded-lg border bg-canvas/60 p-4">
                      <div className="flex items-center gap-2 text-label text-fg-muted">
                        <SiteIcon name={m.source} size={16} className="text-accent-text" />
                        <span>{sourceLabel(m.source)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{languages[m.language]}</span>
                      </div>
                      <p lang={m.language} className="mt-2 font-medium text-fg">
                        {m.title}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <SentimentChip sentiment={m.sentiment} />
                        <span className="text-label text-fg-soft">{m.topic}</span>
                      </div>
                    </article>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:contents">
              <div className="float-a relative z-10 lg:absolute lg:-bottom-10 lg:-left-4 lg:w-60">
                <LiquidGlass className="rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-label font-medium text-fg-soft">Mentions, 14 days</p>
                    <SampleBadge />
                  </div>
                  <p className="mt-2 font-display text-metric font-semibold text-fg">
                    <CountUp value={sampleTrend.reduce((s, d) => s + d.value, 0)} />
                  </p>
                  <div className="mt-3 rounded-md bg-brand-ink p-2">
                    <MiniTrend values={sampleTrend.map((d) => d.value)} className="h-10" />
                  </div>
                </LiquidGlass>
              </div>
              <div className="float-b relative z-10 lg:absolute lg:-top-20 lg:-right-2 lg:w-56">
                <LiquidGlass className="rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-label font-medium text-fg">
                      <SiteIcon name="alerts" size={16} /> Watched word
                    </span>
                    <SampleBadge />
                  </div>
                  <p className="mt-2 text-label text-fg-soft">“delivery” appeared in a new mention on Facebook.</p>
                </LiquidGlass>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
