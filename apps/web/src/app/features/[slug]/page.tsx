import { Reveal } from '@mdt/ui/motion';
import { notFound } from 'next/navigation';
import { SignupLink } from '../../../components/app-links';
import { FeatureLinks } from '../../../components/feature-links';
import { ArrowLink, ClosingCta, Eyebrow, PageHero } from '../../../components/layout';
import { FeatureLimits } from '../../../components/pricing';
import { FeatureSample } from '../../../components/samples';
import { features, getFeature } from '../../../content/features';
import { getPrerenderedPlans } from '../../../lib/plans-server';
import { pageMetadata } from '../../../lib/seo';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => features.map((f) => ({ slug: f.slug }));

export async function generateMetadata({ params }: Props) {
  const feature = getFeature((await params).slug);
  if (!feature) return {};
  return pageMetadata({ title: feature.name, description: feature.lead, path: `/features/${feature.slug}` });
}

export default async function FeaturePage({ params }: Props) {
  const feature = getFeature((await params).slug);
  if (!feature) notFound();
  const plans = await getPrerenderedPlans();

  return (
    <>
      <PageHero eyebrow={feature.name} title={feature.headline} lead={feature.lead} crumbs={[['/', 'Home'], ['/features', 'Features']]}>
        <SignupLink src={`feature-${feature.slug}`} />
      </PageHero>

      <section aria-labelledby="sample-title" className="page-container py-16 lg:py-20">
        <div className="mb-8 max-w-2xl space-y-3">
          <Eyebrow>Interactive sample</Eyebrow>
          <h2 id="sample-title" className="text-title tracking-tight">Try {feature.slug === 'ai-analysis' ? 'AI analysis' : feature.name.toLowerCase()}</h2>
          <p className="text-lead text-fg-soft">{feature.sampleIntro}</p>
        </div>
        <FeatureSample slug={feature.slug} />
      </section>

      <section aria-labelledby="how-title" className="section border-y border-border-warm bg-subtle">
        <div className="page-container grid12 gap-y-10">
          <div className="lg:col-span-4">
            <div className="space-y-4 lg:sticky lg:top-28">
              <Eyebrow>How it works</Eyebrow>
              <h2 id="how-title" className="text-title tracking-tight">Four steps.</h2>
              <ArrowLink href={`/help/${feature.guide}`}>Read the help guide</ArrowLink>
            </div>
          </div>
          <ol className="space-y-10 lg:col-span-7 lg:col-start-6">
            {feature.steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[3rem_1fr] gap-4">
                <span aria-hidden="true" className="grid size-12 place-items-center rounded-full border-2 border-accent bg-card font-display font-semibold text-fg">{i + 1}</span>
                <div>
                  <h3 className="text-section">{s.title}</h3>
                  <p className="mt-2 text-lead text-fg-soft">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="cap-title" className="section page-container">
        <h2 id="cap-title" className="mb-10 text-title tracking-tight">What is included</h2>
        <Reveal className="grid12 gap-y-8">
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-8">
            {feature.capabilities.map((c) => (
              <div key={c.title} className="border-t-2 border-fg pt-4">
                <dt className="font-display text-card-title font-semibold text-fg">{c.title}</dt>
                <dd className="mt-2 text-fg-soft">{c.body}</dd>
              </div>
            ))}
          </dl>
          <aside aria-label="Good to know" className="self-start rounded-lg border border-border-warm bg-signal-surface p-6 lg:col-span-4">
            <p className="flex items-center gap-2 font-display font-semibold text-fg"><span className="signal-dot" aria-hidden="true" /> Good to know</p>
            <ul className="mt-3 space-y-3 text-fg-body">
              {feature.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          </aside>
        </Reveal>
      </section>

      <section aria-labelledby="limits-title" className="page-container pb-20">
        <div className="mb-8 max-w-2xl space-y-3">
          <Eyebrow>Plan limits</Eyebrow>
          <h2 id="limits-title" className="text-title tracking-tight">What each plan allows</h2>
          <p className="text-lead text-fg-soft">{feature.limitIntro}</p>
        </div>
        <FeatureLimits initial={plans} keys={feature.limits} slug={feature.slug} />
      </section>

      <section aria-labelledby="related-title" className="page-container pb-20">
        <h2 id="related-title" className="mb-8 text-section">Related features</h2>
        <FeatureLinks slugs={feature.related} />
      </section>

      <ClosingCta src={`feature-${feature.slug}-closing`} />
    </>
  );
}
