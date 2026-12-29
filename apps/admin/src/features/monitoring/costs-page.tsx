import { Button, DataTable, StatCard, UsageMeter } from '@mdt/ui';
import { BarListChart, dayKey, dayLabel, summarise, TrendChart } from '@mdt/ui/app';
import { Coins, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { useDialog } from '../../components/form';
import { DaysPicker, ListLoading, OrgLink, Panel, RowMenu, Section, useDays } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { errorMessage } from '../../lib/errors';
import { day, formatNumber, formatUsd, label, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';

type Dialog = ReturnType<typeof useDialog>;
const capField = (initial?: number) => ({ name: 'monthlyPostCap', label: 'Monthly X post cap', kind: 'int' as const, hint: '0 to 1,000,000', initial, wide: true });

export function editOrgCap(dialog: Dialog, id: string, current?: number) {
  dialog.open({ endpoint: 'setOrgXCap', id, title: 'Set X post cap', description: 'Limits how many X posts this workspace reads each month.', fields: [capField(current)], submit: 'Save cap', success: 'X cap saved', invalidates: ['spendLimits'] });
}
export function clearOrgCap(dialog: Dialog, id: string) {
  dialog.open({ endpoint: 'clearOrgXCap', id, title: 'Restore the default X cap?', description: 'This workspace goes back to the default monthly cap.', submit: 'Restore default', success: 'Default X cap restored', invalidates: ['spendLimits'] });
}

export function CostsPage() {
  const navigate = useNavigate();
  const access = useCan();
  const dialog = useDialog();
  const [days, setDays] = useDays();
  const costs = useEndpoint('costs', { query: { days } }, { keepPrevious: true });
  const limits = useEndpoint('spendLimits');
  const err = costs.error ? errorMessage(costs.error) : undefined;
  const total = costs.data?.byProvider.reduce((s, p) => s + p.estimated_cost_usd_micros, 0) ?? 0;
  const providers = (costs.data?.byProvider ?? []).map((p) => ({ key: p.provider, label: label(p.provider), value: Math.round(p.estimated_cost_usd_micros / 10_000) / 100 }));
  const orgs = (costs.data?.topOrganizations ?? []).slice(0, 10).map((o) => ({ key: o.organization_id, label: o.name ?? o.organization_id, value: Math.round(o.estimated_cost_usd_micros / 10_000) / 100 }));
  const editable = access.call('setXCap');

  return (
    <Page title="Costs and limits" description="Estimated provider spend and usage caps." actions={<DaysPicker value={days} onChange={setDays} />}>
      <StatCard emphasis label={`Estimated provider cost, last ${days} days`} icon={Coins} value={total} format={formatUsd} loading={costs.isPending} error={err} />
      <div className="grid gap-4 xl:grid-cols-2">
        <BarListChart title="Cost by provider" description="USD" valueLabel="USD" data={providers} summary={summarise('Cost by provider in USD', providers)} loading={costs.isPending} error={err} onRetry={() => void costs.refetch()} />
        <BarListChart title="Top workspaces by cost" description="USD" valueLabel="USD" data={orgs} summary={summarise('Top workspaces by cost in USD', orgs)} loading={costs.isPending} error={err} onRetry={() => void costs.refetch()} onSelect={(id) => void navigate(`/workspaces/${id}`)} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Providers">
          <DataTable caption="Cost by provider" rows={costs.data?.byProvider ?? []} loading={costs.isPending} error={err} onRetry={() => void costs.refetch()} rowKey={(p) => p.provider} columns={[{ id: 'p', header: 'Provider', cell: (p) => label(p.provider) }, { id: 'c', header: 'Estimated cost', align: 'right', cell: (p) => formatUsd(p.estimated_cost_usd_micros) }]} />
        </Section>
        <Section title="Workspaces">
          <DataTable caption="Cost by workspace" rows={costs.data?.topOrganizations ?? []} loading={costs.isPending} error={err} onRetry={() => void costs.refetch()} rowKey={(o) => o.organization_id} columns={[{ id: 'o', header: 'Workspace', cell: (o) => <OrgLink id={o.organization_id} name={o.name} /> }, { id: 'c', header: 'Estimated cost', align: 'right', cell: (o) => formatUsd(o.estimated_cost_usd_micros) }]} />
        </Section>
      </div>
      <QueryState query={limits} skeleton={<ListLoading />}>
        {({ x, youtube }) => {
          const platform = x.caps.find((c) => c.organization_id === null);
          const yt = [...youtube.days].sort((a, b) => a.day.localeCompare(b.day));
          const latest = yt.at(-1);
          const series = yt.map((d) => ({ key: dayKey(d.day), label: dayLabel(d.day), value: d.search_list_used }));
          return (
            <>
              <Section
                title="X post caps"
                action={editable && <Button size="sm" variant="secondary" icon={Pencil} onClick={() => dialog.open({ endpoint: 'setXCap', title: 'Set platform-wide X cap', description: 'Caps X posts read across the whole platform each month.', fields: [capField(platform?.monthly_post_cap)], submit: 'Save cap', success: 'Platform X cap saved', invalidates: ['spendLimits'] })}>Set platform cap</Button>}
              >
                <p className="text-label text-fg-muted">Default per workspace: {formatNumber(x.defaultOrganizationCap)} posts a month.</p>
                <div className="grid gap-4 xl:grid-cols-2">
                  <DataTable
                    caption="X caps"
                    rows={x.caps}
                    rowKey={(c) => c.organization_id ?? 'platform'}
                    columns={[
                      { id: 'o', header: 'Scope', cell: (c) => (c.organization_id ? <OrgLink id={c.organization_id} name={c.organization_name} /> : <strong>Platform-wide</strong>) },
                      { id: 'c', header: 'Monthly cap', align: 'right', cell: (c) => formatNumber(c.monthly_post_cap) },
                      { id: 'u', header: 'Updated', hideBelow: 'md', cell: (c) => when(c.updated_at) },
                      { id: 'a', header: 'Actions', align: 'right', cell: (c) => editable && c.organization_id && <RowMenu label={c.organization_name ?? 'workspace'} items={[{ label: 'Edit cap', onSelect: () => editOrgCap(dialog, c.organization_id!, c.monthly_post_cap) }, { label: 'Restore default', danger: true, onSelect: () => clearOrgCap(dialog, c.organization_id!) }]} /> },
                    ]}
                  />
                  <DataTable
                    caption="X usage this month"
                    rows={x.usage}
                    rowKey={(u) => `${u.organization_id ?? 'platform'}-${u.period_start}`}
                    className="max-h-120 overflow-y-auto"
                    columns={[
                      { id: 'o', header: 'Usage', cell: (u) => (u.organization_id ? <OrgLink id={u.organization_id} /> : <strong>Platform-wide</strong>) },
                      { id: 'p', header: 'Month', hideBelow: 'md', cell: (u) => day(u.period_start) },
                      { id: 'r', header: 'Posts read', align: 'right', cell: (u) => formatNumber(u.posts_read) },
                    ]}
                  />
                </div>
              </Section>
              <Section title="YouTube quota">
                <div className="grid gap-4 xl:grid-cols-2">
                  <Panel title="Daily searches">
                    <UsageMeter label={latest ? `Searches on ${day(latest.day)}` : 'Searches today'} used={latest?.search_list_used ?? 0} limit={youtube.dailySearchLimit} />
                    <p className="mt-3 text-label text-fg-muted">{latest ? `${formatNumber(latest.units_used)} quota units used.` : 'No usage recorded yet.'}</p>
                  </Panel>
                  <TrendChart title="YouTube searches" seriesLabel="Searches" data={series} summary={summarise('YouTube searches', series)} />
                </div>
              </Section>
            </>
          );
        }}
      </QueryState>
      {dialog.element}
    </Page>
  );
}
