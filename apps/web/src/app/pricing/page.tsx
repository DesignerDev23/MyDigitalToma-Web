import { JsonLd } from '../../components/json-ld';
import { SiteIcon } from '../../components/icons';
import { ArrowLink, ClosingCta, Eyebrow, FaqList, PageHero } from '../../components/layout';
import { PricingPage } from '../../components/pricing';
import { pricingFaqs } from '../../content/faq';
import { getPrerenderedPlans } from '../../lib/plans-server';
import { pageMetadata, softwareLd } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Pricing',
  description: 'Compare monthly MyDigitalToma plans in naira, check allowances and find the plan that fits your team.',
  path: '/pricing',
});

export default async function Pricing() {
  const plans = await getPrerenderedPlans();
  return (
    <>
      <JsonLd data={softwareLd(plans ?? undefined)} />
      <PageHero eyebrow="Pricing" title="Plans priced in naira." lead="Choose a monthly plan inside your workspace and pay securely through Paystack." crumbs={[['/', 'Home']]} />
      <div className="page-container py-14 lg:py-20">
        <PricingPage initial={plans} />
      </div>
      <section aria-labelledby="pay-title" className="border-y border-border-warm bg-subtle py-16">
        <div className="page-container grid12 gap-y-8">
          <div className="space-y-4 lg:col-span-5">
            <span className="inline-grid size-12 place-items-center rounded-md bg-signal text-on-signal"><SiteIcon name="billing" /></span>
            <h2 id="pay-title" className="text-title tracking-tight">Payment through Paystack</h2>
            <p className="text-lead text-fg-soft">After you create a workspace, an owner or admin opens Billing and selects a plan. Checkout happens on Paystack, and your plan is activated once the payment is verified.</p>
            <ArrowLink href="/help/billing">Billing help</ArrowLink>
          </div>
          <ul className="divide-y self-center border-y lg:col-span-6 lg:col-start-7">
            {[
              ['Monthly billing', 'Each plan is charged monthly in naira.'],
              ['Receipts', 'Paid invoices can be downloaded as PDF receipts.'],
              ['Add-ons', 'Extend allowances with packs when you need more.'],
              ['Cancel any time', 'A cancelled paid plan runs until the end of its period.'],
            ].map(([t, b]) => (
              <li key={t} className="py-4">
                <p className="font-display font-semibold text-fg">{t}</p>
                <p className="text-fg-soft">{b}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section aria-labelledby="pfaq" className="section page-container grid12 gap-y-8">
        <div className="space-y-4 lg:col-span-4">
          <Eyebrow>Billing questions</Eyebrow>
          <h2 id="pfaq" className="text-title tracking-tight">Good to know</h2>
        </div>
        <div className="lg:col-span-8"><FaqList faqs={pricingFaqs} /></div>
      </section>
      <ClosingCta src="pricing-closing" />
    </>
  );
}
