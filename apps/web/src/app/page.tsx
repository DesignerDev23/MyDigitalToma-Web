import { SampleBadge, SentimentChip } from '@mdt/ui';
import { CountUp, Reveal, TiltCard } from '@mdt/ui/motion';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BentoVisual } from '../components/bento-visuals';
import { buttonClass } from '../components/button-class';
import { HomeHero } from '../components/home-hero';
import { SiteIcon, Tile } from '../components/icons';
import { JsonLd } from '../components/json-ld';
import { LanguageShowcase } from '../components/languages';
import { LazyTrendChart } from '../components/lazy-charts';
import { ArrowLink, ClosingCta, Eyebrow, FaqList, SectionHead } from '../components/layout';
import MentionsDemo from '../components/mentions-demo';
import { PricingPreview } from '../components/pricing';
import { Story } from '../components/story';
import { UseCases } from '../components/use-cases';
import { homeFaqs } from '../content/faq';
import { features } from '../content/features';
import { sampleMentions, sampleTrend } from '../content/sample';
import { solutions } from '../content/solutions';
import { site } from '../lib/config';
import { getPrerenderedPlans } from '../lib/plans-server';
import { pageMetadata, softwareLd } from '../lib/seo';
import { languages, sourceLabel, sources } from '../lib/sources';

export const metadata = pageMetadata({ title: `${site.name}: ${site.tagline}`, description: site.description, path: '/', absolute: true });

function Panel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="depth-raised rounded-xl p-5 sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="ledger uppercase">{label}</p>
        <SampleBadge />
      </div>
      {children}
    </div>
  );
}

const m0 = sampleMentions[1]!;

const storySteps = [
  {
    id: 'monitor',
    title: 'Monitor',
    body: 'Give MyDigitalToma the words that matter. It searches for mentions on a schedule set by your plan and files each result.',
    points: ['Track and Exclude search words', 'News, RSS, YouTube and social sources', 'A run history showing what was saved'],
    visual: (
      <Panel label="Collection">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-tint px-3 py-1.5 text-accent-text">Track: Sahel Harvest</span>
          <span className="rounded-full border border-dashed border-border-strong px-3 py-1.5 text-fg-soft">Exclude: harvest fair</span>
        </div>
        <ul className="mt-6 divide-y border-y">
          {[0, 2, 4].map((i) => {
            const m = sampleMentions[i]!;
            return (
              <li key={m.id} className="flex items-start gap-3 py-4">
                <SiteIcon name={m.source} className="mt-0.5 text-accent-text" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-fg">{m.title}</p>
                  <p className="text-label text-fg-muted">{sourceLabel(m.source)}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex items-center gap-2 text-label text-fg-soft">
          <span className="signal-dot" data-live="true" aria-hidden="true" /> Next automatic collection follows your plan’s frequency
        </p>
      </Panel>
    ),
  },
  {
    id: 'understand',
    title: 'Understand',
    body: 'AI analysis labels each mention so your team can sort a crowded feed. Where it gets something wrong, you correct it.',
    points: ['Sentiment, topic and language', 'Relevance, summary and entities', 'Manual corrections that stay marked'],
    visual: (
      <Panel label="Analysis">
        <p lang={m0.language} className="font-display text-section font-semibold text-fg">“{m0.excerpt}”</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <SentimentChip sentiment={m0.sentiment} />
          {[m0.topic, languages[m0.language], 'Relevant'].map((t) => (
            <span key={t} className="rounded-full border px-2.5 py-0.5 text-label text-fg">{t}</span>
          ))}
        </div>
        <div className="mt-5 rounded-lg bg-subtle p-4">
          <p className="eyebrow">Summary</p>
          <p className="mt-1 text-fg">{m0.summary}</p>
        </div>
        <p className="mt-4 text-label text-fg-muted">Entities: {m0.entities.join(', ')}</p>
      </Panel>
    ),
  },
  {
    id: 'report',
    title: 'Report',
    body: 'Share the month as a PDF report, export rows to a spreadsheet, or ask for a written briefing before a meeting.',
    points: ['Monthly PDF reports, manual or automatic', 'CSV and XLSX exports of up to 5,000 mentions', 'On-demand briefings for 1 to 30 days'],
    visual: (
      <Panel label="Monthly report">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-label text-fg-muted">Mentions this period</p>
            <p className="mt-1 font-display text-metric font-semibold text-fg">
              <CountUp value={sampleTrend.reduce((sum, d) => sum + d.value, 0)} />
            </p>
          </div>
          <div>
            <p className="text-label text-fg-muted">Top topic</p>
            <p className="mt-1 font-display text-section font-semibold text-fg">Expansion</p>
          </div>
        </div>
        <div className="mt-5">
          <LazyTrendChart title="Daily mentions" summary="Sample daily mentions rose from 9 to 31 over 14 days." data={sampleTrend} height={180} />
        </div>
      </Panel>
    ),
  },
];

const spans = ['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-4', 'lg:col-span-8', 'lg:col-span-5', 'lg:col-span-7', 'lg:col-span-12'];

export default async function Home() {
  const plans = await getPrerenderedPlans();
  return (
    <>
      <JsonLd data={softwareLd()} />
      <HomeHero />

      <section aria-labelledby="sources-title" className="border-b border-border-warm bg-card">
        <div className="page-container flex flex-col gap-6 py-10 lg:flex-row lg:items-center lg:gap-12">
          <div className="lg:w-56 lg:shrink-0">
            <h2 id="sources-title" className="text-card-title">Supported sources</h2>
            <p className="text-label text-fg-muted">Availability depends on your plan.</p>
          </div>
          <ul className="grid flex-1 grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            {sources.map((s) => (
              <li key={s.code} className="flex items-start gap-2.5">
                <SiteIcon name={s.code} size={20} className="mt-0.5 text-accent-text" />
                <span>
                  <span className="block font-medium text-fg">{s.label}</span>
                  {s.note && <span className="block text-label text-fg-muted">{s.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="problem-title" className="section page-container">
        <Reveal className="grid12 gap-y-12">
          <div className="lg:col-span-6 lg:pr-10">
            <Eyebrow>The problem</Eyebrow>
            <h2 id="problem-title" className="mt-4 text-title tracking-tight lg:text-display">
              Your story is being told in many places at once.
            </h2>
            <p className="mt-6 max-w-xl text-lead text-fg-soft">
              A headline in the morning, a video by noon, a Facebook thread in Hausa by evening. Most teams piece it together afterwards from screenshots and forwarded links.
            </p>
          </div>
          <ol className="divide-y border-y lg:col-span-6">
            {[
              ['Scattered', 'Coverage lives across news sites, video and social platforms, each checked by hand.'],
              ['Unsorted', 'A pile of links does not tell you what was positive, what was a complaint or what it was about.'],
              ['Forgotten', 'Without a record, last month’s coverage is hard to compare, explain or report.'],
            ].map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[3rem_1fr] gap-4 py-7">
                <span className="font-display text-section font-semibold text-accent-text tabular">0{i + 1}</span>
                <div>
                  <h3 className="text-card-title">{title}</h3>
                  <p className="mt-1 text-fg-soft">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section aria-labelledby="story-title" className="section border-y border-border-warm bg-subtle">
        <div className="page-container">
          <SectionHead id="story-title" eyebrow="How it fits together" title="Monitor. Understand. Report." aside={<ArrowLink href="/how-it-works">See the full setup</ArrowLink>} />
          <Story steps={storySteps} />
        </div>
      </section>

      <section id="demo" aria-labelledby="demo-title" className="section page-container">
        <SectionHead
          id="demo-title"
          eyebrow="Try it"
          title="Walk through a sample record."
          lead="Filter a fictional brand’s mentions by sentiment and source, then open one to see what analysis adds."
          aside={<SampleBadge />}
        />
        <div className="rounded-xl border bg-canvas p-4 shadow-raised sm:p-6">
          <MentionsDemo />
        </div>
      </section>

      <section aria-labelledby="features-title" className="section border-t border-border-warm bg-subtle">
        <div className="page-container">
          <SectionHead id="features-title" eyebrow="Features" title="Seven parts, one record." aside={<ArrowLink href="/features">All features</ArrowLink>} />
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-12">
            {features.map((f, i) => {
              const wide = i === features.length - 1;
              return (
                <li key={f.slug} className={`${spans[i]} ${wide ? 'md:col-span-2' : ''}`}>
                  <Reveal delay={(i % 2) * 0.08} className="h-full">
                    <TiltCard max={3} className={`flex h-full flex-col gap-6 rounded-xl p-6 ${i === 0 ? 'brand-gradient text-fg-body' : 'depth-card'} ${wide ? 'lg:flex-row lg:items-center' : ''}`}>
                      <div data-theme={i === 0 ? 'dark' : undefined} data-surface={i === 0 ? 'ink' : undefined} className="contents">
                        <div className={wide ? 'lg:w-2/5' : ''}>
                          <div className="flex items-start justify-between gap-3">
                            <Tile name={f.slug} />
                            <SampleBadge />
                          </div>
                          <h3 className="mt-4 text-section">
                            <Link href={`/features/${f.slug}`} className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">
                              {f.name} <SiteIcon name="arrow" size={18} />
                            </Link>
                          </h3>
                          <p className="text-fg-soft">{f.short}</p>
                        </div>
                        <div className={wide ? 'flex-1' : 'mt-auto'}>
                          <BentoVisual slug={f.slug} />
                        </div>
                      </div>
                    </TiltCard>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section aria-labelledby="languages-title" className="section page-container">
        <SectionHead
          id="languages-title"
          eyebrow="Five languages"
          title="Read the way people actually speak."
          lead="Analysis recognises English, Hausa, Nigerian Pidgin, Yoruba and Igbo. AI analysis can be wrong, and your team can correct it."
        />
        <LanguageShowcase badge={<SampleBadge />} />
      </section>

      <section aria-labelledby="usecases-title" className="section border-y border-border-warm bg-subtle">
        <div className="page-container">
          <SectionHead id="usecases-title" eyebrow="Use cases" title="Different teams, the same question: what is being said?" />
          <UseCases badge={<SampleBadge />} items={solutions.map(({ slug, name, headline, lead, scenario, workflow }) => ({ slug, name, headline, lead, scenario, steps: workflow.map((w) => w.title) }))} />
        </div>
      </section>

      <section aria-labelledby="security-title" className="section page-container">
        <Reveal className="grid12 gap-y-10">
          <div className="space-y-5 lg:col-span-5">
            <Eyebrow>Security</Eyebrow>
            <h2 id="security-title" className="text-title tracking-tight lg:text-display">Control who sees the record.</h2>
            <p className="text-lead text-fg-soft">Account protection, clear workspace roles and a log of what changed.</p>
            <Link href="/security" className={buttonClass('secondary')}>How security works</Link>
          </div>
          <dl className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:col-span-7">
            {(
              [
                ['key', 'Two-factor sign-in', 'Protect accounts with an authenticator app.'],
                ['roles', 'Four roles', 'Owner, admin, analyst and viewer.'],
                ['audit', 'Audit log', 'Owners and admins can review workspace activity.'],
                ['shield', 'Your data', 'Download your data or delete your account yourself.'],
              ] as const
            ).map(([icon, title, body]) => (
              <div key={title} className="bg-card p-6">
                <dt className="font-display font-semibold text-fg">
                  <span aria-hidden="true" className="mb-4 block text-accent-text">
                    <SiteIcon name={icon} />
                  </span>
                  {title}
                </dt>
                <dd className="mt-1 text-fg-soft">{body}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </section>

      <section aria-labelledby="pricing-title" className="section border-t border-border-warm bg-subtle">
        <div className="page-container">
          <SectionHead id="pricing-title" eyebrow="Pricing" title="Monthly plans in naira." lead="Paid through Paystack. Each plan sets your allowances and sources." aside={<ArrowLink href="/pricing">Compare plans and find yours</ArrowLink>} />
          <PricingPreview initial={plans} />
        </div>
      </section>

      <section aria-labelledby="faq-title" className="section page-container">
        <div className="grid12 gap-y-8">
          <div className="space-y-4 lg:col-span-4">
            <Eyebrow>Questions</Eyebrow>
            <h2 id="faq-title" className="text-title tracking-tight">Before you start.</h2>
            <ArrowLink href="/help">Visit the help centre</ArrowLink>
          </div>
          <div className="lg:col-span-8">
            <FaqList faqs={homeFaqs} />
          </div>
        </div>
      </section>

      <ClosingCta src="home-closing" />
    </>
  );
}
