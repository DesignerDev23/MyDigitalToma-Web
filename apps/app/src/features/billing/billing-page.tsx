import { metrics, type Metric, type Plan, type Subscription, type Usage } from '@mdt/api';
import { Badge, Banner, Button, Card, formatDate, formatNaira, formatNumber, InkPanel, PlanCard, PlanCardSkeleton, Skeleton, SkeletonBlock, sourceInfo, StateView, UsageMeter, usageTone, useToast } from '@mdt/ui';
import { CreditCard, Gauge, Receipt } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAction, useSubscription, useTimeZone, useUsage } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Confirm, Panel, TextLink, useConfirm } from '../../components/kit';
import { ErrorState, QueryState } from '../../components/states';
import { frequencyLabel, plural } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { BillingLayout, invoiceTitle, PaymentUnavailable, subscriptionStatus, useBillingAccess } from './billing-layout';
import { billingReads, isCurrentPlan, metricLabels, paystackUrl, planFeatures, planTagline, toPlanCode, useCheckout } from './checkout';
import { PurchaseDialog } from './purchase-dialog';

function useManageLink() {
  const toast = useToast();
  const link = useAction('manageLink', {
    failure: 'Could not open payment settings',
    onSuccess: ({ link }) => {
      const url = paystackUrl(link);
      if (url) window.location.assign(url);
      else toast.error('Could not open payment settings', 'Please try again.');
    },
  });
  return { open: () => void link.run(), pending: link.pending };
}

function CurrentPlan({ sub, onRenew }: { sub: Subscription; onRenew?: () => void }) {
  const zone = useTimeZone();
  const { manager, canBuy } = useBillingAccess();
  const manage = useManageLink();
  const status = subscriptionStatus(sub);
  const date = (v: string | null) => (v ? formatDate(v, zone) : '');
  const price = sub.recurring_amount_kobo ?? sub.monthly_price_kobo;
  const ended = sub.status === 'expired' || sub.status === 'canceled';
  const summary =
    sub.status === 'trialing'
      ? `Your free trial ends on ${date(sub.trial_ends_at ?? sub.current_period_end)}.`
      : ended
        ? 'Monitoring is paused. Your records stay readable.'
        : sub.status === 'past_due'
          ? 'Your last payment did not go through.'
          : sub.cancel_at_period_end || sub.provider === 'manual'
            ? `Your plan ends on ${date(sub.current_period_end)}.`
            : `Renews on ${date(sub.current_period_end)}.`;
  const renewable = ended || sub.status === 'past_due' || (sub.status === 'active' && (sub.cancel_at_period_end || sub.provider === 'manual'));
  return (
    <InkPanel as="section" className="rounded-xl" contentClassName="flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow">Current plan</p>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <h2 className="mt-3 text-title">{sub.plan_name}</h2>
        <p className="mt-2 text-fg-soft">{summary}</p>
        {sub.status !== 'trialing' && !ended && (
          <p className="mt-4 flex items-baseline gap-2">
            <span className="font-display text-section font-semibold tabular">{formatNaira(price)}</span>
            <span className="text-label text-fg-muted">/ month</span>
          </p>
        )}
      </div>
      {manager && (
        <div className="flex flex-wrap gap-2">
          {sub.provider === 'paystack' && (sub.status === 'active' || sub.status === 'past_due') && (
            <Button variant="secondary" icon={CreditCard} loading={manage.pending} onClick={manage.open}>
              Update payment method
            </Button>
          )}
          {renewable && onRenew && (
            <Button disabled={!canBuy} onClick={onRenew}>
              Renew {sub.plan_name}
            </Button>
          )}
          {sub.status === 'trialing' && (
            <Button onClick={() => document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Choose a plan</Button>
          )}
        </div>
      )}
    </InkPanel>
  );
}

function UsagePanel({ usage }: { usage: Usage }) {
  const can = useCan();
  const keywords = useEndpoint('keywords');
  const members = useEndpoint('memberships');
  const invitations = useEndpoint('invitations', {}, { enabled: can('invitations.read') });
  const competitors = useEndpoint('competitors');
  const now = Date.now();
  const counted: Partial<Record<Metric, { used: number; pending: boolean; failed: boolean }>> = {
    search_words: { used: keywords.data?.filter((k) => k.kind === 'include').length ?? 0, pending: keywords.isPending, failed: !!keywords.error && !keywords.data },
    seats: {
      used: (members.data?.filter((m) => m.status === 'active').length ?? 0) + (invitations.data?.filter((i) => !i.accepted_at && !i.revoked_at && Date.parse(i.expires_at) > now).length ?? 0),
      pending: members.isPending || (can('invitations.read') && invitations.isPending),
      failed: (!!members.error && !members.data) || (!!invitations.error && !invitations.data),
    },
    competitors: { used: competitors.data?.used ?? 0, pending: competitors.isPending, failed: !!competitors.error && !competitors.data },
  };
  const [y, m] = usage.periodStart.split('-').map(Number);
  const resets = y && m ? formatDate(new Date(Date.UTC(y, m, 1)).toISOString(), 'UTC') : null;
  const sources = usage.limits.allowed_sources.filter((s) => s !== 'smart_search');
  return (
    <Panel title="Usage" icon={Gauge} description={resets ? `Monthly allowances reset on ${resets}.` : 'Monthly allowances reset each calendar month.'} action={<TextLink to="/billing/addons">Add-on packs</TextLink>}>
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        {metrics.map((metric) => {
          const limit = usage.limits[metric];
          const c = counted[metric];
          const used = c ? c.used : usage.used[metric as keyof Usage['used']];
          const extra = usage.limits.addons[metric];
          const label = metricLabels[metric].label;
          if (limit <= 0) {
            return (
              <div key={metric} className="flex items-center justify-between gap-3 text-label">
                <span className="font-medium text-fg-soft">{label}</span>
                <span className="text-fg-muted">Not included</span>
              </div>
            );
          }
          return (
            <div key={metric} className="flex flex-col gap-1">
              <UsageMeter label={label} used={used} limit={limit} loading={c?.pending} error={c?.failed ? 'This count did not load' : undefined} action={usageTone(used, limit) !== 'ok' ? <TextLink to={`/billing/addons?metric=${metric}`}>Get more</TextLink> : undefined} />
              {!!extra && <p className="text-label text-fg-muted">Includes {formatNumber(extra)} from add-ons</p>}
              {metric === 'seats' && !can('invitations.read') && <p className="text-label text-fg-muted">Counts members only.</p>}
            </div>
          );
        })}
      </div>
      <dl className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-3">
        <div>
          <dt className="text-label text-fg-muted">Search frequency</dt>
          <dd className="mt-1 font-medium first-letter:uppercase">{frequencyLabel(usage.limits.check_frequency_minutes)}</dd>
        </div>
        <div>
          <dt className="text-label text-fg-muted">History kept</dt>
          <dd className="mt-1 font-medium">{plural(usage.limits.history_retention_days, 'day')}</dd>
        </div>
        <div>
          <dt className="text-label text-fg-muted">Sources</dt>
          <dd className="mt-1 font-medium">{sources.map((s) => sourceInfo(s).label).join(', ') || 'RSS'}</dd>
        </div>
      </dl>
    </Panel>
  );
}

function RecentInvoices() {
  const invoices = useEndpoint('invoices');
  const zone = useTimeZone();
  return (
    <Panel title="Recent payments" icon={Receipt} action={<TextLink to="/billing/invoices">All invoices</TextLink>}>
      <QueryState query={invoices} compact skeleton={<Skeleton className="h-16" />}>
        {(list) => {
          const paid = list.filter((i) => i.status === 'paid').slice(0, 3);
          if (!paid.length) return <p className="text-fg-muted">No payments yet. Receipts appear here after your first payment.</p>;
          return (
            <ul className="divide-y">
              {paid.map((i) => (
                <li key={i.id}>
                  <Link to={`/billing/invoices/${i.id}`} className="-mx-2 flex items-center justify-between gap-4 rounded-sm px-2 py-3 hover:bg-hover">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{invoiceTitle(i)}</span>
                      <span className="text-label text-fg-muted">{formatDate(i.paid_at ?? i.created_at, zone)}</span>
                    </span>
                    <span className="font-medium tabular">{formatNaira(i.amount_kobo)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          );
        }}
      </QueryState>
    </Panel>
  );
}

function CancelPlan({ sub }: { sub: Subscription }) {
  const zone = useTimeZone();
  const confirm = useConfirm<true>();
  const trial = sub.status === 'trialing';
  const cancel = useAction('cancelSubscription', { invalidates: billingReads, inline: true, success: trial ? 'Trial cancelled' : 'Your plan will not renew' });
  if (sub.cancel_at_period_end || !['trialing', 'active', 'past_due'].includes(sub.status)) return null;
  const end = sub.current_period_end ? formatDate(sub.current_period_end, zone) : 'the end of this period';
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-xl">
        <h2 className="text-card-title">{trial ? 'End your trial' : 'Cancel your plan'}</h2>
        <p className="mt-1 text-label text-fg-muted">{trial ? 'Cancelling a trial stops monitoring straight away.' : `You keep full access until ${end}.`}</p>
      </div>
      <Button
        variant="secondary"
        onClick={() => {
          cancel.reset();
          confirm.ask(true);
        }}
      >
        {trial ? 'Cancel trial' : 'Cancel plan'}
      </Button>
      <Confirm
        state={confirm}
        title={() => (trial ? 'Cancel your trial?' : `Cancel ${sub.plan_name}?`)}
        description={() =>
          trial
            ? 'Your trial ends immediately and monitoring pauses. Your records stay readable, and you can choose a plan at any time.'
            : `Your plan stays active until ${end} and will not renew. After that, monitoring pauses and your records stay readable. To renew later you will pay for a new month.`
        }
        confirmLabel={trial ? 'Cancel trial' : 'Cancel plan'}
        pending={cancel.pending}
        error={cancel.message}
        onConfirm={() => cancel.run()}
      />
    </Card>
  );
}

export default function BillingPage() {
  const [params, setParams] = useSearchParams();
  const subscription = useSubscription();
  const usage = useUsage();
  const plans = useEndpoint('plans', {}, { staleTime: 5 * 60_000 });
  const { config, manager, canBuy, paystack } = useBillingAccess();
  const manage = useManageLink();
  const sub = subscription.data;
  const requested = params.get('plan');
  const [choice, setChoice] = useState<Plan | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const fromLink = !dismissed && requested && canBuy && sub && !isCurrentPlan(sub, requested) ? (plans.data?.find((p) => p.code === requested) ?? null) : null;
  const selected = choice ?? fromLink;
  const close = () => {
    setChoice(null);
    setDismissed(true);
    if (requested) setParams({}, { replace: true });
  };
  const checkout = useCheckout(undefined, close);
  const code = selected ? toPlanCode(selected.code) : undefined;
  const currentPlan = plans.data?.find((p) => p.code === sub?.plan_code);

  return (
    <BillingLayout title="Billing" description="Your plan, usage and payments.">
      {params.get('action') === 'update-payment' && sub && manager && (
        <Banner
          tone="warning"
          title="Update your payment method"
          onDismiss={() => setParams({}, { replace: true })}
          action={
            sub.provider === 'paystack' ? (
              <Button size="sm" loading={manage.pending} onClick={manage.open}>
                Open payment settings
              </Button>
            ) : currentPlan && canBuy ? (
              <Button size="sm" onClick={() => setChoice(currentPlan)}>
                Pay for {currentPlan.name}
              </Button>
            ) : undefined
          }
        >
          {sub.provider === 'paystack' ? 'Change the card used for this subscription on Paystack.' : 'There is no saved card to update. Pay for a plan to add one.'}
        </Banner>
      )}
      <PaymentUnavailable config={config.data} />
      {!!config.error && !config.data && (
        <Card>
          <ErrorState compact error={config.error} onRetry={() => void config.refetch()} retrying={config.isFetching} />
        </Card>
      )}
      <QueryState query={subscription} skeleton={<SkeletonBlock label="Loading plan"><Skeleton className="h-48 rounded-xl" /></SkeletonBlock>}>
        {(s) => <CurrentPlan sub={s} onRenew={currentPlan ? () => setChoice(currentPlan) : undefined} />}
      </QueryState>
      <QueryState query={usage} skeleton={<SkeletonBlock label="Loading usage"><Skeleton className="h-72 rounded-lg" /></SkeletonBlock>}>
        {(u) => <UsagePanel usage={u} />}
      </QueryState>
      <section aria-labelledby="plans" className="flex flex-col gap-4">
        <h2 id="plans" className="scroll-mt-24 text-section">
          {checkout.paid ? 'Change plan' : 'Choose a plan'}
        </h2>
        <QueryState
          query={plans}
          skeleton={
            <div className="grid gap-4 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <PlanCardSkeleton key={i} />
              ))}
            </div>
          }
        >
          {(list) =>
            list.length ? (
              <div className="grid gap-4 lg:grid-cols-3">
                {list.map((p) => {
                  const current = isCurrentPlan(sub, p.code);
                  const same = sub?.plan_code === p.code && sub.status !== 'trialing';
                  return (
                    <PlanCard
                      key={p.id}
                      name={p.name}
                      description={planTagline(p)}
                      priceKobo={p.monthly_price_kobo}
                      features={planFeatures(p)}
                      current={current}
                      highlighted={p.code === 'growth'}
                      highlightLabel={p.code === 'growth' ? 'Popular' : undefined}
                      actionLabel={current ? 'Current plan' : !manager ? 'Owners and admins only' : same ? `Renew ${p.name}` : checkout.paid ? `Switch to ${p.name}` : `Choose ${p.name}`}
                      disabled={!canBuy || !sub || !toPlanCode(p.code) || p.monthly_price_kobo <= 0}
                      onAction={() => setChoice(p)}
                    />
                  );
                })}
              </div>
            ) : (
              <Card>
                <StateView kind="empty" compact title="No plans are available" description="Please check back later." onRetry={() => void plans.refetch()} />
              </Card>
            )
          }
        </QueryState>
      </section>
      <RecentInvoices />
      {manager && sub && <CancelPlan sub={sub} />}
      {selected && code && (
        <PurchaseDialog
          key={selected.id}
          open
          onClose={close}
          title={`${selected.name} plan`}
          description="Review what you will pay before checkout."
          line={`${selected.name}, one month`}
          subtotalKobo={selected.monthly_price_kobo}
          target={{ planCode: code }}
          recurring
          paystack={paystack}
          notice={
            checkout.paid ? (
              <Banner tone="info" title="A new month starts today">
                You pay the full price now and a new monthly period begins. Unused time on your current plan is not credited.
              </Banner>
            ) : sub?.status === 'trialing' ? (
              <Banner tone="info">Your paid plan starts as soon as payment is confirmed.</Banner>
            ) : undefined
          }
          pending={checkout.pending}
          error={checkout.code === code ? checkout.error : undefined}
          onConfirm={(extras) => void checkout.start(code, extras)}
        />
      )}
    </BillingLayout>
  );
}
