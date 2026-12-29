import { Reveal, TiltCard } from '@mdt/ui/motion';
import Link from 'next/link';
import { SiteIcon, Tile } from '../../components/icons';
import { ClosingCta, PageHero } from '../../components/layout';
import { solutions } from '../../content/solutions';
import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Solutions',
  description: 'Media monitoring workflows for businesses, agencies, public institutions and NGOs in Nigeria.',
  path: '/solutions',
});

export default function SolutionsPage() {
  return (
    <>
      <PageHero eyebrow="Solutions" title="Built for the teams who watch the news." lead="See how different organisations set up and use a workspace." crumbs={[['/', 'Home']]} />
      <section aria-label="Solutions" className="page-container section">
        <ul className="grid gap-5 lg:grid-cols-12">
          {solutions.map((s, i) => {
            const lead = i === 0;
            return (
              <li key={s.slug} className={i % 4 === 0 || i === 3 ? 'lg:col-span-7' : 'lg:col-span-5'}>
                <Reveal delay={(i % 2) * 0.08} className="h-full">
                  <TiltCard max={3} className={`h-full rounded-xl ${lead ? 'brand-gradient shadow-raised' : 'depth-card'}`}>
                    <div data-theme={lead ? 'dark' : undefined} data-surface={lead ? 'ink' : undefined} className="flex h-full flex-col gap-6 p-7 sm:p-10">
                      <Tile name={s.slug} />
                      <div>
                        <h2 className="text-title tracking-tight">
                          <Link href={`/solutions/${s.slug}`} className="underline-offset-4 after:absolute after:inset-0 after:rounded-xl hover:underline">{s.name}</Link>
                        </h2>
                        <p className="mt-3 max-w-lg text-lead text-fg-soft">{s.short}</p>
                      </div>
                      <ol aria-label={`${s.name} workflow`} className="mt-auto flex flex-wrap gap-2">
                        {s.workflow.map((w) => (
                          <li key={w.title} className="rounded-full border px-3 py-1 text-label text-fg-soft">{w.title}</li>
                        ))}
                      </ol>
                      <span aria-hidden="true" className="inline-flex items-center gap-2 font-medium text-accent-text">View workflow <SiteIcon name="arrow" size={16} /></span>
                    </div>
                  </TiltCard>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </section>
      <ClosingCta src="solutions" />
    </>
  );
}
