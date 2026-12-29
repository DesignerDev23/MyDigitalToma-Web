import { subscriptionStatuses } from '@mdt/api/platform';
import { Badge, Button, DataTable, StatCard, useToast } from '@mdt/ui';
import { BarListChart, DonutChart, fillDays, summarise, TrendChart } from '@mdt/ui/app';
import { CreditCard, Package, Play, RefreshCw, Scale, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { AdminTable, SearchFilter, useListParams } from '../../components/admin-table';
import { useDialog } from '../../components/form';
import { Cell, DaysPicker, FilterSelect, ListLoading, OrgLink, Panel, Section, Status, useDays } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { errorMessage } from '../../lib/errors';
import { date, day, formatNumber, formatUsd, label, naira, options, plural, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';
import { syncPlans } from './catalogue-page';

function Counts({ rows }: { rows: Array<{ status: string; value: string }> }) {
  if (!rows.length) return <p className="text-fg-muted">None yet.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.status} className="flex items-center justify-between gap-3">
          <Status value={r.status} />
          <span className="font-medium tabular text-fg">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function BillingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const access = useCan();
  const dialog = useDialog();
  const [days, setDays] = useDays();
  const billing = useEndpoint('billingOverview', { query: { days } }, { keepPrevious: true });
  const commerce = useEndpoint('commerceOverview', { query: { days } }, { keepPrevious: true });
  const b = billing.data;
  const c = commerce.data;
  const bErr = billing.error ? errorMessage(billing.error) : undefined;
  const cErr = commerce.error ? errorMessage(commerce.error) : undefined;
  const revenue = fillDays((b?.daily ?? []).map((d) => ({ day: d.day, count: d.revenue_kobo / 100 })), days);
  const byStatus = (b?.byStatus ?? []).map((s) => ({ key: s.status, label: label(s.status), value: s.count }));
  const byPlan = (b?.byPlan ?? []).map((p) => ({ key: p.code, label: p.name, value: p.subscribers }));
  const refresh = ['billingOverview', 'commerceOverview', 'subscriptions', 'invoices'] as const;

  return (
    <Page
      title="Billing overview"
      description={b ? `Provider: ${label(b.provider)}${b.paystackMode ? ` · Paystack ${b.paystackMode} mode` : ''}` : 'Revenue and subscriptions.'}
      actions={
        <>
          <DaysPicker value={days} onChange={setDays} />
          {access.call('syncPlans') && (
            <>
              <Button variant="secondary" icon={RefreshCw} onClick={() => syncPlans(dialog)}>Sync plans</Button>
              <Button variant="secondary" icon={Scale} onClick={() => dialog.open({ endpoint: 'reconcile', title: 'Reconcile subscriptions?', description: 'Expires lapsed subscriptions and links pending Paystack subscriptions.', submit: 'Reconcile', success: (r) => `${plural(r.expired, 'subscription')} expired, ${formatNumber(r.linked)} linked`, invalidates: [...refresh] })}>Reconcile</Button>
              <Button
                icon={Play}
                onClick={() =>
                  dialog.open({
                    endpoint: 'runCommerce',
                    title: 'Run the commerce lifecycle now?',
                    description: 'Settles receipts, renews or expires add-ons, applies rewards and sends reminders.',
                    warning: 'This can charge add-on renewals.',
                    emails: 'Customers may be emailed receipts and reminders.',
                    submit: 'Run lifecycle',
                    invalidates: [...refresh, 'addons', 'rewards'],
                    onDone: (r) => toast.success('Lifecycle finished', `${r.receipts} receipts, ${r.addonsRenewed} add-ons renewed, ${r.addonsFailed} failed, ${r.addonsExpired} expired, ${r.rewards} rewards, ${r.notices} notices`),
                  })
                }
              >
                Run lifecycle
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard emphasis label="Monthly recurring revenue" icon={TrendingUp} value={b?.mrrKobo} format={naira} loading={billing.isPending} error={bErr} />
        <StatCard label={`Revenue, last ${days} days`} icon={CreditCard} value={b?.revenueKobo} format={naira} loading={billing.isPending} error={bErr} hint={b && plural(b.payments, 'payment')} />
        <StatCard label="Paying subscriptions" icon={CreditCard} value={b?.payingSubscriptions} loading={billing.isPending} error={bErr} onClick={() => void navigate('/billing/subscriptions')} />
        <StatCard label="Add-on recurring revenue" icon={Package} value={c?.addons.mrr_kobo} format={naira} loading={commerce.isPending} error={cErr} hint={c && `${plural(c.addons.active, 'active add-on')}`} onClick={() => void navigate('/billing/addons')} />
      </div>
      <TrendChart title="Daily revenue" description="In naira" seriesLabel="Revenue (₦)" data={revenue} summary={summarise('Daily revenue in naira', revenue)} loading={billing.isPending} error={bErr} onRetry={() => void billing.refetch()} />
      <div className="grid gap-4 xl:grid-cols-2">
        <DonutChart title="Subscriptions by status" valueLabel="Subscriptions" data={byStatus} summary={summarise('Subscriptions by status', byStatus)} loading={billing.isPending} error={bErr} onRetry={() => void billing.refetch()} onSelect={(s) => void navigate(`/billing/subscriptions?status=${s}`)} />
        <BarListChart title="Subscribers by plan" valueLabel="Subscribers" data={byPlan} summary={summarise('Subscribers by plan', byPlan)} loading={billing.isPending} error={bErr} onRetry={() => void billing.refetch()} onSelect={(p) => void navigate(`/billing/subscriptions?plan=${p}`)} />
      </div>
      <QueryState query={commerce} skeleton={<ListLoading rows={3} />}>
        {(data) => (
          <div className="grid gap-4 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <Section title="Revenue by kind">
                <DataTable
                  caption="Revenue by kind"
                  rows={data.revenue}
                  rowKey={(r) => r.kind}
                  columns={[
                    { id: 'kind', header: 'Kind', cell: (r) => label(r.kind) },
                    { id: 'invoices', header: 'Invoices', align: 'right', cell: (r) => formatNumber(r.invoices) },
                    { id: 'revenue', header: 'Revenue', align: 'right', cell: (r) => naira(r.revenue_kobo) },
                    { id: 'discount', header: 'Discount', align: 'right', hideBelow: 'md', cell: (r) => naira(r.discount_kobo) },
                    { id: 'tax', header: 'Tax', align: 'right', hideBelow: 'md', cell: (r) => naira(r.tax_kobo) },
                  ]}
                />
              </Section>
            </div>
            <div className="flex flex-col gap-4">
              <Panel title="Referrals"><Counts rows={data.referrals.map((r) => ({ status: r.status, value: formatNumber(r.count) }))} /></Panel>
              <Panel title="Rewards"><Counts rows={data.rewards.map((r) => ({ status: r.status, value: plural(r.months, 'month') }))} /></Panel>
            </div>
          </div>
        )}
      </QueryState>
      <Section title="Provider plans">
        <DataTable
          caption="Provider plans"
          rows={b?.providerPlans ?? []}
          loading={billing.isPending}
          error={bErr}
          onRetry={() => void billing.refetch()}
          rowKey={(p) => `${p.provider}-${p.mode}-${p.plan_code}-${p.provider_plan_code}`}
          columns={[
            { id: 'plan', header: 'Plan', cell: (p) => <Cell main={label(p.plan_code)} sub={p.provider_plan_code} /> },
            { id: 'provider', header: 'Provider', cell: (p) => `${label(p.provider)}${p.mode ? ` · ${p.mode}` : ''}` },
            { id: 'amount', header: 'Amount', align: 'right', cell: (p) => naira(p.amount_kobo) },
            { id: 'created', header: 'Created', hideBelow: 'md', cell: (p) => when(p.created_at) },
          ]}
        />
      </Section>
      {dialog.element}
    </Page>
  );
}

export function SubscriptionsPage() {
  const navigate = useNavigate();
  const params = useListParams();
  const usage = useEndpoint('usage');
  const status = params.get('status');
  const plan = params.get('plan');
  const q = params.get('q');
  return (
    <Page title="Subscriptions" description="The latest 200 subscriptions.">
      <AdminTable
        endpoint="subscriptions"
        caption="Subscriptions"
        empty="No subscriptions"
        onRowClick={(s) => void navigate(`/workspaces/${s.organization_id}?tab=billing`)}
        filter={(s) => (!status || s.status === status) && (!plan || s.plan_code === plan) && (!q || (s.organization_name ?? '').toLowerCase().includes(q.toLowerCase()))}
        filters={
          <>
            <div className="w-full sm:w-64"><SearchFilter value={q} label="Search workspaces" onChange={(v) => params.set({ q: v })} /></div>
            <FilterSelect className="w-full sm:w-48" label="Status" all="All status" value={status} onChange={(v) => params.set({ status: v })} options={options(subscriptionStatuses)} />
            <FilterSelect className="w-full sm:w-40" label="Plan" all="All plans" value={plan} onChange={(v) => params.set({ plan: v })} options={options(['starter', 'growth', 'enterprise'])} />
          </>
        }
        columns={[
          { id: 'org', header: 'Workspace', cell: (s) => <OrgLink id={s.organization_id} name={s.organization_name} /> },
          { id: 'plan', header: 'Plan', cell: (s) => <Cell main={label(s.plan_code)} sub={naira(s.monthly_price_kobo)} /> },
          { id: 'status', header: 'Status', cell: (s) => <span className="flex flex-wrap gap-1"><Status value={s.status} />{s.cancel_at_period_end && <Badge tone="warning">Cancels at period end</Badge>}</span> },
          { id: 'provider', header: 'Provider', hideBelow: 'md', cell: (s) => label(s.provider) },
          { id: 'end', header: 'Period ends', hideBelow: 'md', cell: (s) => date(s.status === 'trialing' ? (s.trial_ends_at ?? s.current_period_end) : s.current_period_end) },
        ]}
      />
      <QueryState query={usage} skeleton={<ListLoading />}>
        {(u) => (
          <div className="grid gap-5 xl:grid-cols-2">
            <Section title="Recent usage">
              <DataTable
                caption="Recent usage"
                rows={u.usage}
                rowKey={(r) => `${r.organization_id}-${r.metric}-${r.period_start}`}
                className="max-h-120 overflow-y-auto"
                columns={[
                  { id: 'org', header: 'Workspace', cell: (r) => <OrgLink id={r.organization_id} /> },
                  { id: 'metric', header: 'Metric', cell: (r) => <Cell main={label(r.metric)} sub={day(r.period_start)} /> },
                  { id: 'used', header: 'Used', align: 'right', cell: (r) => formatNumber(r.used) },
                ]}
              />
            </Section>
            <Section title="Provider costs">
              <DataTable
                caption="Provider costs"
                rows={u.costs}
                rowKey={(r) => `${r.organization_id}-${r.provider}`}
                className="max-h-120 overflow-y-auto"
                columns={[
                  { id: 'org', header: 'Workspace', cell: (r) => (r.organization_id ? <OrgLink id={r.organization_id} /> : 'Platform') },
                  { id: 'provider', header: 'Provider', cell: (r) => <Cell main={label(r.provider)} sub={`Quantity ${r.quantity.toLocaleString('en-NG')}`} /> },
                  { id: 'cost', header: 'Cost', align: 'right', cell: (r) => formatUsd(r.estimated_cost_usd_micros) },
                ]}
              />
            </Section>
          </div>
        )}
      </QueryState>
    </Page>
  );
}
