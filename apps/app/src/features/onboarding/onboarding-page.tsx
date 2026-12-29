import { zodResolver } from '@hookform/resolvers/zod';
import type { Organization, OrganizationUpdate, Plan } from '@mdt/api';
import { Badge, Banner, Button, Card, Combobox, ConfirmDialog, Dialog, Field, formatDate, formatNaira, Icon, InkPanel, Input, ListSkeleton, Logo, PlanCard, PlanCardSkeleton, riseIn, SkeletonBlock, Stepper, Switch, useToast } from '@mdt/ui';
import { ArrowLeft, ArrowRight, Bell, Check, Plus, Swords } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAction, useOrganization, useSetCached, useSubscription, useUsage } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Panel } from '../../components/kit';
import { ErrorState, FullPageLoader, QueryState, useTitle } from '../../components/states';
import { normaliseUrl, plural, sourceLabel } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { useSession } from '../../session/session-provider';
import { AlertForm } from '../alerts/alert-form';
import { planFeatures, planTagline, toPlanCode, useCheckout } from '../billing/checkout';
import { CompetitorForm } from '../competitors/competitor-form';
import { KeywordManager } from '../keywords/keyword-manager';
import { FacebookPages, RssFeeds, SourceGrid } from '../sources/source-manager';

const steps = [
  { id: 'brand', label: 'Brand', title: 'Tell us about your brand', intro: 'This is how your workspace appears to your team and in reports.' },
  { id: 'keywords', label: 'Words', title: 'What should we listen for?', intro: 'Add the names people use for your brand, and leave out unrelated meanings.' },
  { id: 'sources', label: 'Sources', title: 'Where should we look?', intro: 'Choose the places MyDigitalToma searches for your mentions.' },
  { id: 'extras', label: 'Extras', title: 'Competitors and alerts', intro: 'Both are optional. You can set them up later.' },
  { id: 'plan', label: 'Plan', title: 'Choose a plan', intro: 'Optional for now. You can keep using your trial and decide later.' },
  { id: 'finish', label: 'Finish', title: 'You are ready to go', intro: 'Review your setup and start monitoring.' },
] as const;

const brandSchema = z.object({
  brandName: z.string().trim().min(2, 'Use at least 2 characters').max(120, 'Use 120 characters or fewer'),
  website: z
    .string()
    .trim()
    .refine((v) => !v || !!normaliseUrl(v), 'Enter a valid website address'),
  industry: z.string().trim().max(120, 'Use 120 characters or fewer'),
  timezone: z.string().min(1, 'Choose a time zone').max(64),
});

function BrandStep({ org, onNext }: { org: Organization; onNext: () => void }) {
  const setCached = useSetCached();
  const form = useForm<z.infer<typeof brandSchema>>({
    resolver: zodResolver(brandSchema),
    defaultValues: { brandName: org.brand_name ?? org.name, website: org.website ?? '', industry: org.industry ?? '', timezone: org.timezone },
  });
  const save = useAction('updateOrganization', {
    inline: true,
    onSuccess: (o) => {
      setCached('organization', () => o);
      onNext();
    },
  });
  const zones = useMemo(() => {
    const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Africa/Lagos', 'UTC'];
    return [...new Set(['Africa/Lagos', org.timezone, ...all])].map((z) => ({ value: z, label: z.replaceAll('_', ' ') }));
  }, [org.timezone]);
  const errors = form.formState.errors;
  const submit = form.handleSubmit((v) => {
    const body: OrganizationUpdate = {};
    if (v.brandName !== org.brand_name) body.brandName = v.brandName;
    const website = v.website ? normaliseUrl(v.website)! : '';
    if (website && website !== org.website) body.website = website;
    if (v.industry && v.industry !== org.industry) body.industry = v.industry;
    if (v.timezone !== org.timezone) body.timezone = v.timezone;
    if (!Object.keys(body).length) return onNext();
    void save.run({ body });
  });
  return (
    <Card>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {save.message && <Banner tone="error">{save.message}</Banner>}
        <Field label="Brand name" required error={errors.brandName?.message}>
          <Input maxLength={120} autoComplete="organization" {...form.register('brandName')} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Website" optional error={errors.website?.message}>
            <Input inputMode="url" placeholder="yourbrand.com" {...form.register('website')} />
          </Field>
          <Field label="Industry" optional error={errors.industry?.message}>
            <Input maxLength={120} placeholder="Food and drink" {...form.register('industry')} />
          </Field>
        </div>
        <Field label="Time zone" hint="Dates across the app use this time zone." error={errors.timezone?.message}>
          <Controller control={form.control} name="timezone" render={({ field }) => <Combobox value={field.value} onValueChange={field.onChange} options={zones} label="Time zone" />} />
        </Field>
        <Button type="submit" iconRight={ArrowRight} loading={save.pending} className="self-end">
          Continue
        </Button>
      </form>
    </Card>
  );
}

const small = (
  <SkeletonBlock label="Loading">
    <ListSkeleton rows={2} />
  </SkeletonBlock>
);

function ExtrasStep() {
  const competitors = useEndpoint('competitors');
  const alerts = useEndpoint('alerts');
  const paused = useMonitoringPaused();
  const [adding, setAdding] = useState<'competitor' | 'alert' | null>(null);
  const c = competitors.data;
  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      <Panel
        title="Competitors"
        icon={Swords}
        description={c && c.limit > 0 ? `${c.used} of ${c.limit} used` : undefined}
        action={
          c &&
          c.limit > 0 &&
          c.used < c.limit &&
          !paused && (
            <Button size="sm" variant="secondary" icon={Plus} onClick={() => setAdding('competitor')}>
              Add competitor
            </Button>
          )
        }
      >
        <QueryState query={competitors} skeleton={small} compact>
          {(d) =>
            d.limit <= 0 ? (
              <p className="text-fg-soft">Competitor tracking is available on the Growth plan or with a competitor add-on. You can choose a plan in the next step.</p>
            ) : d.competitors.length ? (
              <ul className="divide-y">
                {d.competitors.map((x) => (
                  <li key={x.id} className="py-2.5 font-medium text-fg">
                    {x.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-fg-soft">Compare your coverage with other brands.</p>
            )
          }
        </QueryState>
      </Panel>
      <Panel
        title="Alerts"
        icon={Bell}
        action={
          alerts.data && (
            <Button size="sm" variant="secondary" icon={Plus} onClick={() => setAdding('alert')}>
              Add alert
            </Button>
          )
        }
      >
        <QueryState query={alerts} skeleton={small} compact>
          {(list) =>
            list.length ? (
              <ul className="divide-y">
                {list.map((a) => (
                  <li key={a.id} className="py-2.5 font-medium text-fg">
                    {a.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-fg-soft">Get told when a watched word appears or negative coverage rises.</p>
            )
          }
        </QueryState>
      </Panel>
      <Dialog open={adding === 'competitor'} onOpenChange={(o) => !o && setAdding(null)} title="Add a competitor">
        {adding === 'competitor' && <CompetitorForm onDone={() => setAdding(null)} onCancel={() => setAdding(null)} />}
      </Dialog>
      <Dialog open={adding === 'alert'} onOpenChange={(o) => !o && setAdding(null)} title="Create an alert" size="lg">
        {adding === 'alert' && <AlertForm onDone={() => setAdding(null)} onCancel={() => setAdding(null)} />}
      </Dialog>
    </div>
  );
}

function PlanStep({ complete }: { complete: () => Promise<boolean> }) {
  const plans = useEndpoint('plans', {}, { staleTime: 5 * 60_000 });
  const config = useEndpoint('billingConfig');
  const subscription = useSubscription();
  const manager = useCan()('billing.manage');
  const checkout = useCheckout(complete);
  const [choice, setChoice] = useState<Plan | null>(null);
  const sub = subscription.data;
  const available = manager && !!config.data?.configured;
  return (
    <div className="flex flex-col gap-5">
      {sub?.status === 'trialing' && sub.trial_ends_at && (
        <Banner tone="info" title={`Your trial runs until ${formatDate(sub.trial_ends_at)}`} action={config.data?.mode === 'test' && <Badge tone="warning">Test mode</Badge>}>
          Choosing a plan now finishes setup and takes you to checkout.
        </Banner>
      )}
      {config.data && !config.data.configured && <Banner tone="neutral">Payments are unavailable right now. Continue with your trial and choose a plan later.</Banner>}
      {!!config.error && <ErrorState compact error={config.error} onRetry={() => void config.refetch()} retrying={config.isFetching} />}
      {checkout.error && <Banner tone="error">{checkout.error}</Banner>}
      <QueryState
        query={plans}
        skeleton={
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <PlanCardSkeleton key={i} />
            ))}
          </div>
        }
      >
        {(list) => (
          <div className="grid gap-4 xl:grid-cols-3">
            {list.map((p) => {
              const current = sub?.status === 'active' && sub.plan_code === p.code;
              return (
                <PlanCard
                  key={p.id}
                  className="p-5"
                  name={p.name}
                  description={planTagline(p)}
                  priceKobo={p.monthly_price_kobo}
                  features={planFeatures(p)}
                  current={current}
                  highlighted={p.code === 'growth'}
                  highlightLabel={sub?.status === 'trialing' && sub.plan_code === p.code ? 'Your trial plan' : undefined}
                  actionLabel={current ? 'Your plan' : `Choose ${p.name}`}
                  onAction={available && toPlanCode(p.code) ? () => setChoice(p) : undefined}
                  loading={checkout.pending && checkout.code === p.code}
                  disabled={checkout.pending}
                />
              );
            })}
          </div>
        )}
      </QueryState>
      <ConfirmDialog
        open={!!choice}
        onOpenChange={(o) => !o && setChoice(null)}
        title={choice ? `Continue with ${choice.name}?` : ''}
        description={choice ? `Setup will be marked complete and you will go to checkout for ${formatNaira(choice.monthly_price_kobo)} a month.${checkout.paid ? ' Changing plans starts a new full-price monthly payment.' : ''}` : ''}
        confirmLabel="Go to checkout"
        onConfirm={() => {
          const code = choice && toPlanCode(choice.code);
          setChoice(null);
          if (code) void checkout.start(code);
        }}
      />
    </div>
  );
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-t py-4 first:border-t-0 first:pt-0">
      <dt className="eyebrow mb-1.5">{label}</dt>
      <dd className="text-fg-body">{children}</dd>
    </div>
  );
}

function Pills({ items, empty }: { items: string[] | undefined; empty: string }) {
  if (!items) return <span className="text-label text-fg-muted">Loading…</span>;
  if (!items.length) return <span className="text-label text-fg-muted">{empty}</span>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.slice(0, 8).map((i) => (
        <li key={i} className="max-w-full truncate rounded-full bg-tint px-2.5 py-1 text-label text-fg">
          {i}
        </li>
      ))}
      {items.length > 8 && <li className="px-1 py-1 text-label text-fg-muted">+{items.length - 8}</li>}
    </ul>
  );
}

function Summary({ org }: { org: Organization }) {
  const keywords = useEndpoint('keywords');
  const sources = useEndpoint('sources');
  const usage = useUsage();
  const competitors = useEndpoint('competitors');
  const alerts = useEndpoint('alerts');
  const sub = useSubscription().data;
  const allowed = usage.data?.limits.allowed_sources;
  const on = sources.data?.filter((s) => s.enabled && s.connector_code !== 'smart_search' && (!allowed || s.connector_code === 'rss' || allowed.includes(s.connector_code))).map((s) => sourceLabel(s.connector_code));
  const excluded = keywords.data?.filter((k) => k.kind === 'exclude').length ?? 0;
  return (
    <dl>
      <SummaryRow label="Brand">
        <p className="font-display text-section break-words text-fg">{org.brand_name || org.name}</p>
        {(org.industry || org.website) && <p className="text-label break-all text-fg-muted">{[org.industry, org.website?.replace(/^https?:\/\//, '').replace(/\/$/, '')].filter(Boolean).join(' · ')}</p>}
      </SummaryRow>
      <SummaryRow label="Search words">
        <Pills items={keywords.data?.filter((k) => k.kind === 'include').map((k) => k.phrase)} empty="No words yet" />
        {excluded > 0 && <p className="mt-1.5 text-label text-fg-muted">{plural(excluded, 'word')} excluded</p>}
      </SummaryRow>
      <SummaryRow label="Sources">
        <Pills items={on} empty="No sources on" />
      </SummaryRow>
      <SummaryRow label="Competitors">
        <Pills items={competitors.data?.competitors.map((c) => c.name)} empty="None added" />
      </SummaryRow>
      <SummaryRow label="Alerts">
        <Pills items={alerts.data?.map((a) => a.name)} empty="None added" />
      </SummaryRow>
      <SummaryRow label="Plan">{sub ? `${sub.plan_name}${sub.status === 'trialing' ? ' (trial)' : ''}` : '…'}</SummaryRow>
    </dl>
  );
}

function Celebration({ started }: { started: string | null }) {
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-4">
      <InkPanel className="w-full max-w-xl rounded-xl" contentClassName="flex flex-col items-center gap-5 px-6 py-14 text-center sm:px-12">
        <div className="relative grid size-20 place-items-center">
          {!reduced &&
            Array.from({ length: 12 }, (_, i) => {
              const angle = (i / 12) * Math.PI * 2;
              return (
                <motion.span
                  key={i}
                  aria-hidden="true"
                  className={`absolute size-2 rounded-full ${i % 2 ? 'bg-signal' : 'bg-accent'}`}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{ x: Math.cos(angle) * 80, y: Math.sin(angle) * 80, opacity: 0, scale: 0.4 }}
                  transition={{ duration: 0.9, ease: 'easeOut', delay: 0.1 }}
                />
              );
            })}
          <motion.span className="grid size-20 place-items-center rounded-full bg-accent text-on-accent" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
            <Icon icon={Check} size={36} />
          </motion.span>
        </div>
        <h1 ref={heading} tabIndex={-1} className="text-title text-fg outline-none">
          Your record has started
        </h1>
        <p className="max-w-sm text-fg-soft">{started ? 'We are searching for your first mentions now.' : 'Everything is saved. You can change any of this from the sidebar.'}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={() => void navigate('/', { replace: true })}>Open dashboard</Button>
          {started && (
            <Button variant="secondary" onClick={() => void navigate(`/collection/${started}`, { replace: true })}>
              Watch the search
            </Button>
          )}
        </div>
      </InkPanel>
    </div>
  );
}

function Wizard({ org, onFinished, onLeave }: { org: Organization; onFinished: (run: string | null) => void; onLeave: () => void }) {
  const [params, setParams] = useSearchParams();
  const index = Math.max(0, steps.findIndex((s) => s.id === params.get('step')));
  const step = steps[index]!;
  const heading = useRef<HTMLHeadingElement>(null);
  const keywords = useEndpoint('keywords');
  const paused = useMonitoringPaused();
  const toast = useToast();
  const setCached = useSetCached();
  const { logout } = useSession();
  const [search, setSearch] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const tracked = keywords.data?.filter((k) => k.kind === 'include').length ?? 0;
  const complete = useAction('completeOnboarding', { failure: 'Could not finish setup' });
  const collect = useAction('startCollection', { invalidates: ['collectionRuns', 'dashboard'], inline: true });
  const markDone = () => setCached('organization', (o) => ({ ...o, onboarding_completed_at: new Date().toISOString() }));

  const go = (i: number) => {
    setParams({ step: steps[i]!.id });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => heading.current?.focus());
  };

  const finish = async () => {
    setFinishing(true);
    if (!(await complete.run())) return setFinishing(false);
    let run: string | null = null;
    if (search && tracked && !paused) {
      const started = await collect.run();
      if (started) run = started.id;
      else toast.error('Setup is saved, but the first search did not start', 'You can start it from the dashboard.');
    }
    onFinished(run);
    markDone();
  };

  const next = () => go(index + 1);
  const blocked = step.id === 'keywords' && tracked === 0;

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Logo className="h-7" />
          <div className="flex gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link to="/workspaces">Workspaces</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void logout()}>
              Sign out
            </Button>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 pt-4 pb-12 sm:px-8">
          <Stepper steps={[...steps]} current={index} onStepClick={go} />
          <motion.div key={step.id} variants={riseIn} initial="hidden" animate="visible" className="mt-10">
            <h1 ref={heading} tabIndex={-1} className="text-title outline-none">
              {step.title}
            </h1>
            <p className="mt-2 mb-8 max-w-2xl text-fg-soft">{step.intro}</p>
            {step.id === 'brand' && <BrandStep org={org} onNext={next} />}
            {step.id === 'keywords' && <KeywordManager />}
            {step.id === 'sources' && (
              <div className="flex flex-col gap-5">
                <h2 className="sr-only">Sources</h2>
                <SourceGrid compact />
                <RssFeeds />
                <FacebookPages />
              </div>
            )}
            {step.id === 'extras' && <ExtrasStep />}
            {step.id === 'plan' && (
              <PlanStep
                complete={async () => {
                  if (!(await complete.run())) return false;
                  onLeave();
                  markDone();
                  return true;
                }}
              />
            )}
            {step.id === 'finish' && (
              <Card className="flex flex-col gap-5">
                <div className="lg:hidden">
                  <Summary org={org} />
                </div>
                {tracked && !paused ? (
                  <Switch label="Search for mentions now" description="Start your first search as soon as setup is finished." checked={search} onCheckedChange={setSearch} />
                ) : (
                  <p className="text-fg-soft">{paused ? 'Searches will begin once your plan is active.' : 'Add a word to track before searching for mentions.'}</p>
                )}
              </Card>
            )}
          </motion.div>
          {step.id !== 'brand' && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
              <Button variant="ghost" icon={ArrowLeft} onClick={() => go(index - 1)} disabled={finishing}>
                Back
              </Button>
              <div className="flex flex-wrap items-center gap-3">
                {blocked && <p className="text-label text-fg-muted">Add at least one word to track</p>}
                {step.id === 'finish' ? (
                  <Button icon={Check} loading={finishing} loadingLabel="Finishing" onClick={() => void finish()}>
                    Finish setup
                  </Button>
                ) : (
                  <Button iconRight={ArrowRight} onClick={next} disabled={blocked}>
                    {step.id === 'plan' ? 'Decide later' : 'Continue'}
                  </Button>
                )}
              </div>
            </div>
          )}
          <details className="depth-card mt-8 rounded-lg p-4 lg:hidden">
            <summary className="min-h-8 cursor-pointer font-medium text-fg">Your setup so far</summary>
            <div className="mt-4">
              <Summary org={org} />
            </div>
          </details>
        </main>
      </div>
      <InkPanel as="aside" pattern="dots" fade="corner" className="sticky top-0 hidden h-dvh lg:block" contentClassName="flex h-full flex-col overflow-y-auto p-8">
        <h2 className="mb-6 text-card-title text-fg">Your setup</h2>
        <Summary org={org} />
      </InkPanel>
    </div>
  );
}

export default function OnboardingPage() {
  useTitle('Set up your workspace');
  const org = useOrganization();
  const can = useCan();
  const [done, setDone] = useState<{ run: string | null } | null>(null);
  const [leaving, setLeaving] = useState(false);
  if (done) return <Celebration started={done.run} />;
  if (!can('org.update')) return <Navigate to="/" replace />;
  if (org.error && !org.data) return <ErrorState error={org.error} onRetry={() => void org.refetch()} retrying={org.isFetching} />;
  if (!org.data) return <FullPageLoader />;
  if (org.data.onboarding_completed_at && !leaving) return <Navigate to="/" replace />;
  return <Wizard org={org.data} onFinished={(run) => setDone({ run })} onLeave={() => setLeaving(true)} />;
}
