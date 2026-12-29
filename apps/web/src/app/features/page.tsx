import { Reveal } from '@mdt/ui/motion';
import Link from 'next/link';
import { SiteIcon, Tile } from '../../components/icons';
import { ClosingCta, PageHero } from '../../components/layout';
import { features, type FeatureSlug } from '../../content/features';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Features',
  description: 'Monitoring, AI analysis, alerts, competitor comparison, smart search, briefings, reports and exports in MyDigitalToma.',
  path: '/features',
});

const groups: Array<{ title: string; body: string; slugs: FeatureSlug[] }> = [
  { title: 'Find', body: 'Collect mentions from the sources your plan includes, and search social media when you need to look further.', slugs: ['monitoring', 'smart-search'] },
  { title: 'Read', body: 'Sort coverage by tone and topic, and hear about the changes that matter to you.', slugs: ['ai-analysis', 'alerts', 'competitors'] },
  { title: 'Share', body: 'Turn the record into something colleagues, clients and partners can use.', slugs: ['briefings', 'reports'] },
];

export default function FeaturesPage() {
  return (
    <>
      <PageHero eyebrow="Features" title="Everything in the record, explained." lead="Each feature works from the same collection of mentions. Try a sample on every page." crumbs={[['/', 'Home']]} />
      <div className="page-container">
        {groups.map((g, i) => (
          <section key={g.title} aria-labelledby={`g-${g.title}`} className="grid12 gap-y-8 border-b border-border-warm py-16 last:border-b-0">
            <Reveal className="lg:col-span-4 lg:pr-8">
              <p className="ledger">0{i + 1}</p>
              <h2 id={`g-${g.title}`} className="mt-2 text-display font-bold tracking-tight">{g.title}</h2>
              <p className="mt-4 text-lead text-fg-soft">{g.body}</p>
            </Reveal>
            <ul className="divide-y border-y lg:col-span-8">
              {g.slugs.map((slug) => {
                const f = features.find((x) => x.slug === slug)!;
                return (
                  <li key={slug} className="group relative grid gap-4 py-8 sm:grid-cols-[auto_1fr] sm:gap-6 xl:grid-cols-[auto_1fr_auto]">
                    <Tile name={slug} />
                    <div>
                      <h3 className="text-section">
                        <Link href={`/features/${slug}`} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline">{f.name}</Link>
                      </h3>
                      <p className="mt-2 max-w-2xl text-fg-soft">{f.lead}</p>
                      <span aria-hidden="true" className="mt-3 inline-flex items-center gap-2 font-medium text-accent-text">
                        Try the sample <SiteIcon name="arrow" size={16} className="transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                    <ol aria-label={`${f.name} steps`} className="hidden w-48 space-y-1 text-label text-fg-muted xl:block">
                      {f.steps.map((s) => <li key={s.title} className="flex gap-2"><SiteIcon name="arrow" size={14} className="mt-0.5" />{s.title}</li>)}
                    </ol>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <ClosingCta src="features" />
    </>
  );
}
