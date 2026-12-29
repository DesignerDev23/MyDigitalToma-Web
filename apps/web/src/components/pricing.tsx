'use client';

import type { Plan } from '@mdt/api/plans';
import { formatNaira, formatNumber } from '@mdt/ui';
import Link from 'next/link';
import { useId, useState } from 'react';
import { planSignupSrc } from '../lib/links';
import { findPlan, initialNeeds, limitRows, limitValue, needFields, planSources, planTagline, shortfalls, sliderRange, type LimitKey, type NeedKey, type PlanNeeds } from '../lib/plans';
import { sourceLabel, sources } from '../lib/sources';
import { SignupLink } from './app-links';
import { buttonClass } from './button-class';
import { usePlans } from './use-plans';

function PlansState({ loading, retry }: { loading: boolean; retry: () => void }) {
  if (loading) {
    return (
      <div role="status" className="grid gap-4 lg:grid-cols-3">
        <span className="sr-only">Loading plans</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="depth-card space-y-4 rounded-xl p-6" aria-hidden="true">
            <div className="skeleton h-6 w-1/3" />
            <div className="skeleton h-10 w-1/2" />
            <div className="skeleton h-4" />
            <div className="skeleton h-4 w-2/3" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div role="alert" className="depth-card flex flex-col items-start gap-4 rounded-xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <p className="font-display text-card-title font-semibold text-fg">We could not load the current plans</p>
        <p className="mt-1 text-fg-soft">Check your connection and try again.</p>
      </div>
      <button type="button" className={buttonClass('primary')} onClick={retry}>
        Try again
      </button>
    </div>
  );
}

function PlanCard({ plan, highlighted, label, compact, placement }: { plan: Plan; highlighted: boolean; label?: string; compact?: boolean; placement: string }) {
  const keys: Array<Exclude<LimitKey, 'allowed_sources'>> = compact
    ? ['monthly_mentions', 'search_words', 'seats', 'check_frequency_minutes']
    : ['monthly_mentions', 'search_words', 'seats', 'check_frequency_minutes', 'competitors', 'smart_searches_per_month', 'ai_briefings_per_month'];
  return (
    <article
      aria-labelledby={`${placement}-${plan.code}`}
      data-theme={highlighted ? 'dark' : undefined}
      data-surface={highlighted ? 'ink' : undefined}
      className={`relative flex h-full flex-col gap-6 rounded-xl p-6 transition-transform duration-300 sm:p-7 ${highlighted ? 'brand-gradient shadow-floating lg:-translate-y-3' : 'depth-card'}`}
    >
      <header className="space-y-3">
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
          <h3 id={`${placement}-${plan.code}`} className="text-section">
            {plan.name}
          </h3>
          {label && <span className="rounded-full bg-signal px-2.5 py-1 text-label font-semibold text-on-signal">{label}</span>}
        </div>
        <p className="text-fg-soft">{planTagline(plan)}</p>
      </header>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-metric font-semibold tracking-tight text-fg tabular">{formatNaira(plan.monthly_price_kobo)}</span>
        <span className="text-fg-muted">per month</span>
      </p>
      <dl className="flex-1 divide-y border-y">
        {keys.map((k) => (
          <div key={k} className="flex flex-wrap justify-between gap-x-4 py-2.5">
            <dt className="text-fg-soft">{limitRows[k].label}</dt>
            <dd className="font-medium text-fg tabular">{limitValue(plan, k)}</dd>
          </div>
        ))}
      </dl>
      {!compact && <p className="text-label text-fg-soft">Sources: {planSources(plan).map(sourceLabel).join(', ')}</p>}
      <SignupLink src={planSignupSrc(plan.code, placement)} tone={highlighted ? 'primary' : 'secondary'} className="w-full">
        Start with {plan.name}
      </SignupLink>
    </article>
  );
}

function PlanGrid({ plans, highlight, label, compact, placement }: { plans: Plan[]; highlight?: string; label?: string; compact?: boolean; placement: string }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {plans.map((p) => (
        <li key={p.id}>
          <PlanCard plan={p} highlighted={p.code === highlight} label={p.code === highlight ? label : undefined} compact={compact} placement={placement} />
        </li>
      ))}
    </ul>
  );
}

const defaultHighlight = (plans: Plan[]) => (plans.find((p) => p.code === 'growth') ?? plans[Math.floor(plans.length / 2)])?.code;

export function PricingPreview({ initial }: { initial: Plan[] | null }) {
  const { plans, loading, retry } = usePlans(initial);
  if (!plans) return <PlansState loading={loading} retry={retry} />;
  return <PlanGrid plans={plans} highlight={defaultHighlight(plans)} compact placement="home-pricing" />;
}

function PlanFinder({ plans, needs, setNeeds }: { plans: Plan[]; needs: PlanNeeds; setNeeds: (n: PlanNeeds) => void }) {
  const id = useId();
  const match = findPlan(plans, needs);
  const largest = plans[plans.length - 1]!;
  return (
    <section aria-labelledby={`${id}-title`} className="depth-raised grid12 gap-y-8 rounded-xl p-6 sm:p-8">
      <div className="lg:col-span-4">
        <h2 id={`${id}-title`} className="text-section">
          Plan finder
        </h2>
        <p className="mt-2 text-fg-soft">Set what your team expects to use. We highlight the lowest-priced plan that covers all four.</p>
        <div role="status" className="mt-6 rounded-lg border bg-subtle p-4">
          {match ? (
            <>
              <p className="flex items-center gap-2 font-display text-card-title font-semibold text-fg">
                <span className="signal-dot" aria-hidden="true" /> {match.name} fits
              </p>
              <p className="mt-1 text-fg-soft tabular">{formatNaira(match.monthly_price_kobo)} per month</p>
            </>
          ) : (
            <>
              <p className="font-display text-card-title font-semibold text-fg">No single plan fits all of these.</p>
              <p className="mt-1 text-fg-soft">
                Add-ons may help. {largest.name} falls short on {shortfalls(largest, needs).map((k) => needFields[k].label.toLowerCase()).join(', ')}, and add-on packs can extend allowances in your workspace.
              </p>
            </>
          )}
        </div>
      </div>
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:col-span-8">
        {(Object.keys(needFields) as NeedKey[]).map((k) => {
          const range = sliderRange(plans, k);
          return (
            <div key={k}>
              <div className="flex justify-between gap-3">
                <label htmlFor={`${id}-${k}`} className="font-medium text-fg">
                  {needFields[k].label}
                </label>
                <output htmlFor={`${id}-${k}`} className="font-display font-semibold text-fg tabular">
                  {formatNumber(needs[k])}
                </output>
              </div>
              <input
                id={`${id}-${k}`}
                type="range"
                className="range"
                {...range}
                value={needs[k]}
                aria-valuetext={formatNumber(needs[k])}
                onChange={(e) => setNeeds({ ...needs, [k]: Number(e.target.value) })}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ComparisonTable({ plans, highlight }: { plans: Plan[]; highlight?: string }) {
  const keys = (Object.keys(limitRows) as LimitKey[]).filter((k): k is Exclude<LimitKey, 'allowed_sources'> => k !== 'allowed_sources');
  const allSources = [...new Set(plans.flatMap(planSources))].sort((a, b) => sources.findIndex((s) => s.code === a) - sources.findIndex((s) => s.code === b));
  const cell = (p: Plan) => `px-4 py-4 tabular ${p.code === highlight ? 'bg-tint' : ''}`;
  return (
    <div role="region" aria-labelledby="compare-title" tabIndex={0} className="depth-card overflow-x-auto rounded-xl">
      <table className="w-full min-w-180 border-collapse text-left">
        <caption className="sr-only">Comparison of monthly prices and limits for each plan</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className="sticky left-0 bg-card px-4 py-4 text-fg-soft">Plan</th>
            {plans.map((p) => (
              <th key={p.id} scope="col" className={`${cell(p)} font-display text-card-title text-fg`}>
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          <tr>
            <th scope="row" className="sticky left-0 bg-card px-4 py-4 font-medium text-fg">Monthly price</th>
            {plans.map((p) => (
              <td key={p.id} className={`${cell(p)} font-semibold text-fg`}>{formatNaira(p.monthly_price_kobo)}</td>
            ))}
          </tr>
          {keys.map((k) => (
            <tr key={k}>
              <th scope="row" className="sticky left-0 bg-card px-4 py-4 font-medium text-fg">{limitRows[k].label}</th>
              {plans.map((p) => (
                <td key={p.id} className={cell(p)}>{limitValue(p, k)}</td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="rowgroup" colSpan={plans.length + 1} className="bg-subtle px-4 py-3 text-left eyebrow">Sources for automatic collection</th>
          </tr>
          {allSources.map((code) => (
            <tr key={code}>
              <th scope="row" className="sticky left-0 bg-card px-4 py-4 font-medium text-fg">{sourceLabel(code)}</th>
              {plans.map((p) => (
                <td key={p.id} className={cell(p)}>{planSources(p).includes(code) ? 'Included' : 'Not included'}</td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="sticky left-0 bg-card px-4 py-4 font-medium text-fg">TikTok through smart search</th>
            {plans.map((p) => (
              <td key={p.id} className={cell(p)}>{p.smart_searches_per_month > 0 ? 'Uses smart search credits' : 'No credits included'}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function PricingBody({ plans }: { plans: Plan[] }) {
  const [custom, setCustom] = useState<PlanNeeds | null>(null);
  const needs = custom ?? initialNeeds(plans);
  const match = findPlan(plans, needs);
  return (
    <div className="space-y-16">
      <PlanFinder plans={plans} needs={needs} setNeeds={setCustom} />
      <section aria-labelledby="plans-title">
        <h2 id="plans-title" className="sr-only">Plans</h2>
        <PlanGrid plans={plans} highlight={match?.code} label="Fits your needs" placement="pricing" />
      </section>
      <section aria-labelledby="compare-title" className="space-y-6">
        <h2 id="compare-title" className="text-title tracking-tight">Compare every limit</h2>
        <ComparisonTable plans={plans} highlight={match?.code} />
      </section>
    </div>
  );
}

export function PricingPage({ initial }: { initial: Plan[] | null }) {
  const { plans, loading, retry } = usePlans(initial);
  if (!plans) return <PlansState loading={loading} retry={retry} />;
  return <PricingBody plans={plans} />;
}

export function FeatureLimits({ initial, keys, slug }: { initial: Plan[] | null; keys: LimitKey[]; slug: string }) {
  const { plans, loading, retry } = usePlans(initial);
  if (!plans) return <PlansState loading={loading} retry={retry} />;
  return (
    <div role="region" aria-label="Plan limits" tabIndex={0} className="depth-card overflow-x-auto rounded-xl">
      <table className="w-full min-w-150 text-left">
        <caption className="sr-only">Plan limits for this feature</caption>
        <thead className="bg-subtle">
          <tr>
            <th scope="col" className="px-5 py-4 text-fg-soft">Limit</th>
            {plans.map((p) => (
              <th key={p.id} scope="col" className="px-5 py-4 align-top">
                <span className="block font-display text-card-title text-fg">{p.name}</span>
                <span className="block text-label font-normal text-fg-soft tabular">{formatNaira(p.monthly_price_kobo)} per month</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {keys.map((k) => (
            <tr key={k}>
              <th scope="row" className="px-5 py-4 align-top font-medium text-fg">{limitRows[k].label}</th>
              {plans.map((p) => (
                <td key={p.id} className="px-5 py-4 align-top tabular">
                  {k === 'allowed_sources' ? planSources(p).map(sourceLabel).join(', ') : limitValue(p, k)}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <td className="px-5 py-4">
              <Link href="/pricing" className="link inline-flex min-h-11 items-center">Full pricing</Link>
            </td>
            {plans.map((p) => (
              <td key={p.id} className="px-5 py-4">
                <SignupLink src={planSignupSrc(p.code, `feature-${slug}`)} tone="secondary">Choose {p.name}</SignupLink>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
