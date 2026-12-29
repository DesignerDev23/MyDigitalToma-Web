import { InkPanel, SampleBadge } from '@mdt/ui';
import { Reveal } from '@mdt/ui/motion';
import { ArrowLink, ClosingCta, PageHero } from '../../components/layout';
import { LazyBarChart } from '../../components/lazy-charts';
import { sampleMentions } from '../../content/sample';
import { pageMetadata } from '../../lib/seo';
import { sourceLabel, sources } from '../../lib/sources';

export const metadata = pageMetadata({
  title: 'How it works',
  description: 'From creating a workspace to your first monthly report: how MyDigitalToma collects, analyses and shares mentions.',
  path: '/how-it-works',
});

const steps = [
  { title: 'Create your workspace', body: 'Sign up with your name, email and organisation, then verify your email. You become the owner of a new workspace.', link: ['/help/getting-started', 'Getting started guide'] },
  { title: 'Describe your brand', body: 'Add your brand name, website, industry and time zone during setup.', link: ['/help/getting-started', 'Workspace setup'] },
  { title: 'Add search words', body: 'List the names and phrases to track, and exclude words that bring in unrelated results.', link: ['/help/search-words', 'Writing search words'] },
  { title: 'Choose sources', body: 'Enable the sources in your plan, add RSS feeds and add Facebook pages you want watched.', link: ['/help/sources', 'About sources'] },
  { title: 'Let collection run', body: 'MyDigitalToma searches for mentions automatically at your plan’s frequency. You can also run a collection yourself.', link: ['/features/monitoring', 'Monitoring'] },
  { title: 'Review the analysis', body: 'Each mention receives sentiment, topic, language, relevance, a summary and entities. AI analysis can be wrong, and you can correct it.', link: ['/features/ai-analysis', 'AI analysis'] },
  { title: 'Act and share', body: 'Set alerts, compare competitors, generate a briefing when you need one, and send a monthly PDF report or spreadsheet export.', link: ['/features/reports', 'Reports and exports'] },
] as const;

export default function HowItWorks() {
  const bySource = sources
    .map((s) => ({ key: s.code, label: sourceLabel(s.code), value: sampleMentions.filter((m) => m.source === s.code).length }))
    .filter((d) => d.value);
  return (
    <>
      <PageHero eyebrow="How it works" title="From search words to a shared record." lead="Setup is guided. After that, collection and analysis run in the background while your team reviews what matters." crumbs={[['/', 'Home']]} />
      <div className="page-container section grid12 gap-y-12">
        <ol className="relative space-y-12 border-l lg:col-span-7">
          {steps.map((s, i) => (
            <li key={s.title} className="relative pl-8 sm:pl-12">
              <span aria-hidden="true" className={`absolute top-2 -left-1.5 size-3 rounded-full ring-4 ring-canvas ${i === 4 ? 'bg-signal' : 'bg-accent'}`} />
              <Reveal>
                <p className="ledger">0{i + 1}</p>
                <h2 className="mt-1 text-section">{s.title}</h2>
                <p className="mt-2 max-w-xl text-lead text-fg-soft">{s.body}</p>
                <ArrowLink href={s.link[0]}>{s.link[1]}</ArrowLink>
              </Reveal>
            </li>
          ))}
        </ol>
        <aside className="lg:col-span-5" aria-label="Sample insights">
          <div className="space-y-4 lg:sticky lg:top-28">
            <InkPanel pattern={null} className="rounded-xl p-6" contentClassName="flex items-center justify-between gap-4">
              <p className="font-display text-card-title font-semibold text-fg">Insights show where coverage came from.</p>
              <SampleBadge />
            </InkPanel>
            <LazyBarChart title="Mentions by source" description="From the sample set on this website" summary="Sample mentions split across eight sources, with X appearing twice." data={bySource} />
            <p className="text-label text-fg-muted">Coverage is never complete. It depends on what each source makes available.</p>
          </div>
        </aside>
      </div>
      <ClosingCta src="how-it-works" />
    </>
  );
}
