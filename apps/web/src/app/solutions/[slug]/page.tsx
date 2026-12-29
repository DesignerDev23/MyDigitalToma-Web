import { SampleBadge } from '@mdt/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SignupLink } from '../../../components/app-links';
import { buttonClass } from '../../../components/button-class';
import { FeatureLinks } from '../../../components/feature-links';
import { ClosingCta, Eyebrow, PageHero, SectionHead } from '../../../components/layout';
import { Workflow } from '../../../components/workflow';
import { getSolution, solutions } from '../../../content/solutions';
import { pageMetadata } from '../../../lib/seo';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => solutions.map((s) => ({ slug: s.slug }));

export async function generateMetadata({ params }: Props) {
  const s = getSolution((await params).slug);
  return s ? pageMetadata({ title: `Media monitoring for ${s.name === 'NGOs' ? 'NGOs' : s.name.toLowerCase()}`, description: s.lead, path: `/solutions/${s.slug}` }) : {};
}

export default async function SolutionPage({ params }: Props) {
  const s = getSolution((await params).slug);
  if (!s) notFound();
  return (
    <>
      <PageHero eyebrow={s.name} title={s.headline} lead={s.lead} crumbs={[['/', 'Home'], ['/solutions', 'Solutions']]}>
        <SignupLink src={`solution-${s.slug}`} />
      </PageHero>
      <section aria-labelledby="ch-title" className="page-container grid12 gap-y-8 py-16 lg:py-20">
        <div className="space-y-4 lg:col-span-4">
          <Eyebrow>The challenge</Eyebrow>
          <h2 id="ch-title" className="text-title tracking-tight">What gets in the way</h2>
        </div>
        <dl className="grid gap-8 md:grid-cols-3 lg:col-span-8">
          {s.challenges.map((c) => (
            <div key={c.title} className="border-t-2 border-fg pt-4">
              <dt className="font-display text-card-title font-semibold text-fg">{c.title}</dt>
              <dd className="mt-2 text-fg-soft">{c.body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="wf-title" className="section border-y border-border-warm bg-subtle">
        <div className="page-container">
          <SectionHead id="wf-title" eyebrow="A sample workflow" title={s.scenario} lead="Step through how a team might use the workspace from setup to reporting." />
          <Workflow steps={s.workflow} badge={<SampleBadge />} />
        </div>
      </section>
      <section aria-labelledby="sf-title" className="section page-container">
        <SectionHead id="sf-title" eyebrow="Features used" title="The tools in this workflow" lead="Some features and sources depend on your plan’s allowances." aside={<Link href="/pricing" className={buttonClass('secondary')}>Check plan limits</Link>} />
        <FeatureLinks slugs={s.features} />
        <nav aria-label="Other solutions" className="mt-12 flex flex-wrap items-center gap-3">
          <span className="text-fg-soft">Other solutions:</span>
          {solutions.filter((o) => o.slug !== s.slug).map((o) => (
            <Link key={o.slug} href={`/solutions/${o.slug}`} className="toggle">{o.name}</Link>
          ))}
        </nav>
      </section>
      <ClosingCta src={`solution-${s.slug}-closing`} />
    </>
  );
}
