import { ListSkeleton, SkeletonBlock, StatCard } from '@mdt/ui';
import { dayKey, dayLabel, MultiLineChart, summarise, TrendChart } from '@mdt/ui/app';
import { AlertTriangle, Building2, CreditCard, Newspaper, TrendingUp, Users } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { DaysPicker, OrgLink, Panel, TextLink, useDays } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { errorMessage } from '../../lib/errors';
import { naira, plural, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';
import { Backlog, ConnectorSummary, Integrations, RecentFailures } from '../system/system-shared';

export function DashboardPage() {
  const navigate = useNavigate();
  const access = useCan();
  const [days, setDays] = useDays();
  const metrics = useEndpoint('metrics');
  const trends = useEndpoint('trends', { query: { days } }, { keepPrevious: true });
  const billing = useEndpoint('billingOverview', { query: { days } }, { keepPrevious: true });
  const system = useEndpoint('system');
  const activity = useEndpoint('audit');
  const m = metrics.data;
  const t = trends.data ?? [];
  const metricError = metrics.error ? errorMessage(metrics.error) : undefined;
  const billingError = billing.error ? errorMessage(billing.error) : undefined;
  const trendError = trends.error ? errorMessage(trends.error) : undefined;
  const mentions = t.map((d) => ({ key: dayKey(d.day), label: dayLabel(d.day), value: d.mentions }));
  const growth = t.map((d) => ({ key: dayKey(d.day), label: dayLabel(d.day), values: { organizations: d.organizations, users: d.users } }));

  return (
    <Page title="Dashboard" description="How the platform is doing." actions={<DaysPicker value={days} onChange={setDays} />}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard emphasis label="Workspaces" icon={Building2} value={m?.organizations} loading={metrics.isPending} error={metricError} onClick={() => void navigate('/workspaces')} />
        <StatCard label="Users" icon={Users} value={m?.users} loading={metrics.isPending} error={metricError} onClick={() => void navigate('/users')} />
        <StatCard label="Mentions" icon={Newspaper} value={m?.mentions} loading={metrics.isPending} error={metricError} trend={t.map((d) => d.mentions)} />
        <StatCard label="Failed collection runs" icon={AlertTriangle} value={m?.failedCollectionRuns} loading={metrics.isPending} error={metricError} onClick={access.call('runs') ? () => void navigate('/monitoring/runs?status=failed') : undefined} />
      </div>
      {access.call('billingOverview') && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard label="Monthly recurring revenue" icon={TrendingUp} value={billing.data?.mrrKobo} format={naira} loading={billing.isPending} error={billingError} onClick={() => void navigate('/billing')} />
          <StatCard label={`Revenue, last ${days} days`} icon={CreditCard} value={billing.data?.revenueKobo} format={naira} loading={billing.isPending} error={billingError} hint={billing.data ? plural(billing.data.payments, 'payment') : undefined} onClick={() => void navigate('/billing/invoices')} />
          <StatCard label="Paying subscriptions" icon={Building2} value={billing.data?.payingSubscriptions} loading={billing.isPending} error={billingError} onClick={() => void navigate('/billing/subscriptions')} />
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <TrendChart title="Mentions collected" description={`Last ${days} days`} data={mentions} summary={summarise('Mentions collected', mentions)} loading={trends.isPending} error={trendError} onRetry={() => void trends.refetch()} />
        <MultiLineChart title="New workspaces and users" description={`Last ${days} days`} data={growth} series={[{ key: 'organizations', label: 'Workspaces' }, { key: 'users', label: 'Users' }]} summary={`${t.reduce((s, d) => s + d.organizations, 0)} new workspaces and ${t.reduce((s, d) => s + d.users, 0)} new users in the last ${days} days.`} loading={trends.isPending} error={trendError} onRetry={() => void trends.refetch()} />
      </div>
      {access.call('system') && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Backlog" action={<TextLink to="/system">Health</TextLink>}>
            <QueryState query={system} compact skeleton={<SkeletonBlock><ListSkeleton rows={5} /></SkeletonBlock>}>{(s) => <Backlog backlog={s.backlog} />}</QueryState>
          </Panel>
          <Panel title="Integrations" action={<TextLink to="/monitoring/connectors">Connectors</TextLink>}>
            <QueryState query={system} compact skeleton={<SkeletonBlock><ListSkeleton rows={5} /></SkeletonBlock>}>{(s) => <Integrations integrations={s.integrations} />}</QueryState>
          </Panel>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <ConnectorSummary />
        <RecentFailures />
      </div>
      <Panel title="Recent activity" action={<TextLink to="/system/audit">Audit log</TextLink>}>
        <QueryState query={activity} compact skeleton={<SkeletonBlock><ListSkeleton rows={4} /></SkeletonBlock>}>
          {(rows) =>
            rows.length ? (
              <ul className="divide-y">
                {rows.slice(0, 6).map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                    <span className="min-w-0 font-medium break-words text-fg">{e.action}</span>
                    <span className="flex flex-wrap items-center gap-3 text-label text-fg-muted">
                      {e.organization_id && <OrgLink id={e.organization_id} />}
                      {when(e.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-fg-muted">No recent activity.</p>
            )
          }
        </QueryState>
      </Panel>
    </Page>
  );
}
