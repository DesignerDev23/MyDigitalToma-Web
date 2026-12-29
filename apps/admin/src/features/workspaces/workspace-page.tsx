import { usageMetrics, type PlatformEndpoint, type PlatformResponse } from '@mdt/api/platform';
import { Badge, Banner, Button, DataTable, Dropdown, Icon, sourceInfo, StateView, Switch, TabPanel, Tabs, UsageMeter } from '@mdt/ui';
import { CalendarPlus, ChevronDown, Crown, Gift, Package, Pencil, Play, Plus, Receipt, RotateCw, Trash2, UserMinus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useApi } from '../../api/context';
import { useEndpoint } from '../../api/hooks';
import { reasonField, useDialog } from '../../components/form';
import { BackLink, Cell, ExternalLinkTo, Facts, IdText, ListLoading, Panel, RowMenu, Section, Status, UserLink, useTab, YesNo } from '../../components/kit';
import { NoAccess, useCan } from '../../permissions/gate';
import { Page, PageSkeleton, QueryState } from '../../components/states';
import { errorMessage, isStatus } from '../../lib/errors';
import { date, day, formatNumber, isoToLagosInput, label, naira, options, plural, sourceLabel, when } from '../../lib/format';
import { metricOptions, planOptions, subscriptionOptions } from '../../lib/options';
import { AddonsTable } from '../billing/catalogue-page';
import { InvoicesTable } from '../billing/invoices-page';
import { ReferralsTable, RewardsTable } from '../billing/promotions-page';
import { clearOrgCap, editOrgCap } from '../monitoring/costs-page';
import { CompetitorsTable, RunsTable } from '../monitoring/monitoring-page';
import { GrantCountdown, SnapshotPanel, useGrant, useGrantDialog } from '../support/support-page';
import { AuditTable } from '../system/audit-page';
import { InvitationsTable } from './workspaces-page';

type Detail = PlatformResponse<'organization'>;
type Org = Detail['organization'];
const refresh: PlatformEndpoint[] = ['organization', 'searchOrganizations', 'organizations', 'subscriptions', 'billingOverview', 'metrics'];

function Overview({ d }: { d: Detail }) {
  const access = useCan();
  const o = d.organization;
  const hidden = access.role === 'support' && !o.plan_code;
  return (
    <div className="flex flex-col gap-5">
      <Panel title="Workspace">
        <Facts
          className="lg:grid-cols-3"
          items={[
            ['Name', o.name],
            ['Slug', o.slug],
            ['Status', <Status key="s" value={o.status} />],
            ['Country', o.country_code],
            ['Default language', label(o.default_language)],
            ['Created', when(o.created_at)],
            ['Plan', hidden ? 'Not available' : label(o.plan_code)],
            ['Subscription', hidden ? 'Not available' : <Status key="b" value={o.subscription_status} />],
            ['Members', formatNumber(d.members.filter((m) => m.status === 'active').length)],
            ['Workspace ID', <IdText key="i" id={o.id} />],
          ]}
        />
      </Panel>
      {access.call('snapshot') && <SnapshotPanel organizationId={o.id} />}
    </div>
  );
}

function Members({ d }: { d: Detail }) {
  const api = useApi();
  const access = useCan();
  const dialog = useDialog();
  const id = d.organization.id;
  const active = d.members.filter((m) => m.status === 'active');
  const owners = active.filter((m) => m.role === 'owner').length;
  const candidates = active.filter((m) => m.role !== 'owner');
  const editable = access.call('addMember');
  const membership = (userId: string) => async () => {
    const user = await api.call('user', { id: userId }).catch((err: unknown) => {
      throw new Error(errorMessage(err));
    });
    const found = user.memberships.find((m) => m.organization_id === id);
    if (!found) throw new Error('This membership could not be found.');
    return found.id;
  };
  const after: PlatformEndpoint[] = ['organization', 'user'];
  return (
    <div className="flex flex-col gap-5">
      <Section
        title="Members"
        action={
          editable && (
            <div className="flex flex-wrap gap-2">
              {candidates.length > 0 && <Button size="sm" variant="secondary" icon={Crown} onClick={() => dialog.open({ endpoint: 'transferOwnership', id, title: 'Transfer ownership', description: 'Previous owners become admins.', fields: [{ name: 'userId', label: 'New owner', kind: 'select', wide: true, options: candidates.map((m) => ({ value: m.user_id, label: m.full_name || m.email, description: label(m.role) })) }], submit: 'Transfer ownership', emails: true, success: 'Ownership transferred', invalidates: after })}>Transfer ownership</Button>}
              <Button size="sm" icon={Plus} onClick={() => dialog.open({ endpoint: 'addMember', id, title: 'Add a member', fields: [{ name: 'userId', label: 'User', kind: 'user', wide: true }, { name: 'role', label: 'Role', kind: 'select', options: options(['owner', 'admin', 'analyst', 'viewer']), initial: 'viewer', wide: true }], submit: 'Add member', emails: true, success: 'Member added', invalidates: after })}>Add member</Button>
            </div>
          )
        }
      >
        <DataTable
          caption="Members"
          rows={d.members}
          rowKey={(m) => m.user_id}
          columns={[
            { id: 'user', header: 'Member', cell: (m) => <Cell main={<UserLink id={m.user_id}>{m.full_name || m.email}</UserLink>} sub={m.email} /> },
            { id: 'role', header: 'Role', cell: (m) => <>{label(m.role)}{m.status !== 'active' && <span className="mt-1 block md:hidden"><Status value={m.status} /></span>}</> },
            { id: 'status', header: 'Membership', hideBelow: 'md', cell: (m) => <Status value={m.status} /> },
            { id: 'account', header: 'Account', hideBelow: 'md', cell: (m) => <Status value={m.user_status} /> },
            {
              id: 'actions',
              header: 'Actions',
              align: 'right',
              cell: (m) => {
                if (!editable || m.status !== 'active') return null;
                if (m.role === 'owner' && owners <= 1) return <span className="text-label text-fg-muted">Only owner</span>;
                const name = m.full_name || m.email;
                return (
                  <RowMenu
                    label={name}
                    items={[
                      { label: 'Change role', icon: Pencil, onSelect: () => dialog.open({ endpoint: 'updateMember', id, resolveSub: membership(m.user_id), title: `Change ${name}'s role`, fields: [{ name: 'role', label: 'Role', kind: 'select', options: options(['admin', 'analyst', 'viewer']), initial: m.role === 'owner' ? 'admin' : m.role, wide: true }], submit: 'Change role', emails: true, success: 'Role changed', invalidates: after }) },
                      { label: 'Remove', icon: UserMinus, danger: true, onSelect: () => dialog.open({ endpoint: 'removeMember', id, resolveSub: membership(m.user_id), title: `Remove ${name}?`, description: 'They lose access to this workspace.', submit: 'Remove member', destructive: true, emails: true, success: 'Member removed', invalidates: after }) },
                    ]}
                  />
                );
              },
            },
          ]}
        />
      </Section>
      {access.call('invitations') && <Section title="Invitations"><InvitationsTable organizationId={id} /></Section>}
      {dialog.element}
    </div>
  );
}

function Billing({ o }: { o: Org }) {
  const access = useCan();
  const dialog = useDialog();
  const subs = useEndpoint('subscriptions');
  const packs = useEndpoint('packs', {}, { enabled: access.call('grantAddon') });
  const sub = subs.data?.find((s) => s.organization_id === o.id);
  const id = o.id;
  const paystack = sub?.provider === 'paystack';
  const canExtend = ['trialing', 'expired', 'canceled'].includes(o.subscription_status ?? '') && (!paystack || sub?.cancel_at_period_end);

  const editSubscription = () =>
    dialog.open({
      endpoint: 'updateSubscription',
      id,
      title: 'Change subscription',
      description: 'Only the fields you change are sent.',
      changedOnly: true,
      fields: [
        { name: 'planCode', label: 'Plan', kind: 'select', options: planOptions, initial: o.plan_code },
        { name: 'status', label: 'Status', kind: 'select', options: subscriptionOptions, initial: o.subscription_status },
        { name: 'currentPeriodEnd', label: 'Period ends', kind: 'datetime', initial: o.current_period_end },
        { name: 'trialEndsAt', label: 'Trial ends', kind: 'datetime', optional: true, nullable: true, initial: o.trial_ends_at, hint: 'Clear to remove' },
        { name: 'cancelAtPeriodEnd', label: 'Cancel at period end', kind: 'switch', initial: sub?.cancel_at_period_end ?? false },
        reasonField,
      ],
      warning: (v) => {
        const detaches = v.planCode !== (o.plan_code ?? '') || v.status !== (o.subscription_status ?? '') || v.currentPeriodEnd !== isoToLagosInput(o.current_period_end);
        if (detaches) return 'Changing the plan, status or period end makes this a manual subscription and stops Paystack renewals.';
        if (paystack && sub?.cancel_at_period_end && v.cancelAtPeriodEnd === false) return 'A cancelled Paystack subscription cannot be resumed here. The customer must check out again.';
        return undefined;
      },
      submit: 'Save subscription',
      emails: true,
      success: 'Subscription updated',
      invalidates: refresh,
    });

  return (
    <div className="flex flex-col gap-5">
      <Panel
        title="Subscription"
        action={
          access.call('updateSubscription') && (
            <div className="flex flex-wrap gap-2">
              {o.subscription_status && <Button size="sm" icon={Pencil} onClick={editSubscription}>Change</Button>}
              {canExtend && <Button size="sm" variant="secondary" icon={CalendarPlus} onClick={() => dialog.open({ endpoint: 'extendTrial', id, title: 'Extend trial', fields: [{ name: 'days', label: 'Days', kind: 'int', initial: 7, hint: '1 to 90', wide: true }, reasonField], submit: 'Extend trial', emails: true, success: 'Trial extended', invalidates: refresh })}>Extend trial</Button>}
            </div>
          )
        }
      >
        <Facts
          className="lg:grid-cols-3"
          items={[
            ['Plan', label(o.plan_code)],
            ['Status', <Status key="s" value={o.subscription_status} />],
            ['Period ends', when(o.current_period_end)],
            ['Trial ends', when(o.trial_ends_at)],
            ['Provider', sub ? label(sub.provider) : 'Unknown'],
            ['Cancel at period end', sub ? (sub.cancel_at_period_end ? 'Yes' : 'No') : 'Unknown'],
            sub && ['Monthly price', naira(sub.monthly_price_kobo)],
          ]}
        />
        {access.call('createInvoice') && (
          <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
            <Button
              size="sm"
              variant="secondary"
              icon={Receipt}
              onClick={() =>
                dialog.open({
                  endpoint: 'createInvoice',
                  id,
                  title: 'Create an invoice',
                  fields: [
                    { name: 'amountKobo', label: 'Amount', kind: 'money' },
                    { name: 'planCode', label: 'Plan', kind: 'select', options: planOptions, optional: true, placeholder: 'Current plan' },
                    { name: 'status', label: 'Status', kind: 'select', options: options(['paid', 'open']), initial: 'paid' },
                    { name: 'months', label: 'Months', kind: 'int', initial: 1, hint: '1 to 12' },
                    { name: 'activate', label: 'Activate subscription', hint: 'Starts a manual subscription for this period.', kind: 'switch', show: (v) => v.status === 'paid' },
                  ],
                  transform: (b) => ({ ...b, activate: b.status === 'paid' && b.activate === true }),
                  submit: 'Create invoice',
                  emails: true,
                  success: 'Invoice created',
                  invalidates: [...refresh, 'invoices', 'commerceOverview'],
                })
              }
            >
              Create invoice
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={Package}
              onClick={() =>
                dialog.open({
                  endpoint: 'grantAddon',
                  id,
                  title: 'Grant a free add-on',
                  fields: [
                    { name: 'code', label: 'Add-on pack', kind: 'select', wide: true, options: (packs.data ?? []).map((p) => ({ value: p.code, label: p.name, description: `${formatNumber(p.quantity)} ${label(p.metric).toLowerCase()}` })) },
                    { name: 'units', label: 'Units', kind: 'int', initial: 1, hint: '1 to 10' },
                    { name: 'days', label: 'Days', kind: 'int', initial: 30, hint: '1 to 3,660' },
                    reasonField,
                  ],
                  submit: 'Grant add-on',
                  emails: true,
                  success: (r) => `Add-on granted until ${date(r.ends_at)}`,
                  invalidates: ['addons', 'packs', 'commerceOverview'],
                })
              }
            >
              Grant add-on
            </Button>
            <Button size="sm" variant="secondary" icon={Gift} onClick={() => dialog.open({ endpoint: 'grantReward', id, title: 'Grant free months', fields: [{ name: 'months', label: 'Months', kind: 'int', initial: 1, hint: '1 to 12', wide: true }, reasonField], submit: 'Grant reward', emails: true, success: 'Reward granted', invalidates: ['rewards', 'commerceOverview'] })}>
              Grant reward
            </Button>
          </div>
        )}
      </Panel>
      <Section title="Invoices"><InvoicesTable organizationId={id} /></Section>
      <Section title="Add-ons"><AddonsTable organizationId={id} /></Section>
      <Section title="Referrals"><ReferralsTable organizationId={id} /></Section>
      <Section title="Rewards"><RewardsTable organizationId={id} /></Section>
      {dialog.element}
    </div>
  );
}

function Usage({ d }: { d: Detail }) {
  const access = useCan();
  const dialog = useDialog();
  const id = d.organization.id;
  const quotas = useEndpoint('quotaOverrides', { id });
  const limits = useEndpoint('spendLimits');
  const editable = access.call('setQuota');
  const setQuota = (metric?: string, value?: number) =>
    dialog.open({ endpoint: 'setQuota', id, title: 'Set a quota override', fields: [{ name: 'metric', label: 'Metric', kind: 'select', options: metricOptions, initial: metric }, { name: 'limitValue', label: 'Limit', kind: 'int', initial: value }], submit: 'Save override', emails: true, success: 'Quota override saved', invalidates: ['quotaOverrides'] });
  const cap = limits.data?.x.caps.find((c) => c.organization_id === id);
  const used = limits.data?.x.usage.find((u) => u.organization_id === id)?.posts_read ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <Section
        title="Usage"
        action={access.call('setUsage') && <Button size="sm" variant="secondary" icon={Pencil} onClick={() => dialog.open({ endpoint: 'setUsage', id, title: "Set this month's usage", fields: [{ name: 'metric', label: 'Metric', kind: 'select', options: options(usageMetrics) }, { name: 'used', label: 'Used', kind: 'int' }], submit: 'Save usage', success: 'Usage updated', invalidates: ['organization', 'usage'] })}>Set usage</Button>}
      >
        <DataTable
          caption="Usage"
          rows={d.usage}
          rowKey={(u) => `${u.metric}-${u.period_start}`}
          columns={[
            { id: 'metric', header: 'Metric', cell: (u) => label(u.metric) },
            { id: 'period', header: 'Period', cell: (u) => day(u.period_start) },
            { id: 'used', header: 'Used', align: 'right', cell: (u) => formatNumber(u.used) },
          ]}
        />
      </Section>
      {access.call('quotaOverrides') && (
        <Section title="Quota overrides" action={editable && <Button size="sm" icon={Plus} onClick={() => setQuota()}>Add override</Button>}>
          <QueryState query={quotas} skeleton={<ListLoading rows={2} />}>
            {(rows) => (
              <DataTable
                caption="Quota overrides"
                rows={rows}
                rowKey={(q) => q.metric}
                empty={<StateView kind="empty" compact title="No overrides" description="This workspace uses its plan limits." />}
                columns={[
                  { id: 'metric', header: 'Metric', cell: (q) => label(q.metric) },
                  { id: 'limit', header: 'Limit', align: 'right', cell: (q) => formatNumber(q.limit_value) },
                  { id: 'updated', header: 'Updated', hideBelow: 'md', cell: (q) => when(q.updated_at) },
                  { id: 'actions', header: 'Actions', align: 'right', cell: (q) => editable && <RowMenu label={label(q.metric)} items={[{ label: 'Edit', icon: Pencil, onSelect: () => setQuota(q.metric, q.limit_value) }, { label: 'Remove', icon: Trash2, danger: true, onSelect: () => dialog.open({ endpoint: 'deleteQuota', id, sub: q.metric, title: `Remove the ${label(q.metric).toLowerCase()} override?`, description: 'The workspace returns to its plan limit.', submit: 'Remove override', destructive: true, emails: true, success: 'Override removed', invalidates: ['quotaOverrides'] }) }]} /> },
                ]}
              />
            )}
          </QueryState>
        </Section>
      )}
      {access.call('spendLimits') && (
        <Panel
          title="X post cap"
          description={cap ? 'Custom cap for this workspace.' : 'Using the default cap.'}
          action={
            access.call('setOrgXCap') && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => editOrgCap(dialog, id, cap?.monthly_post_cap ?? limits.data?.x.defaultOrganizationCap)}>Set cap</Button>
                {cap && <Button size="sm" variant="ghost" onClick={() => clearOrgCap(dialog, id)}>Restore default</Button>}
              </div>
            )
          }
        >
          <QueryState query={limits} compact skeleton={<ListLoading rows={1} />}>
            {(l) => <UsageMeter label="X posts read this month" used={used} limit={cap?.monthly_post_cap ?? l.x.defaultOrganizationCap} />}
          </QueryState>
        </Panel>
      )}
      {dialog.element}
    </div>
  );
}

function Monitoring({ id }: { id: string }) {
  const access = useCan();
  const dialog = useDialog();
  const data = useEndpoint('monitoring', { id });
  return (
    <div className="flex flex-col gap-5">
      {access.call('monitoring') && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button icon={Play} onClick={() => dialog.open({ endpoint: 'runCollection', id, title: 'Start a collection run?', description: 'Collects new mentions for this workspace now.', submit: 'Start run', success: 'Collection run started', invalidates: ['runs'] })}>Run collection</Button>
            <Button
              variant="secondary"
              icon={RotateCw}
              onClick={() =>
                dialog.open({
                  endpoint: 'requeueAnalysis',
                  id,
                  title: 'Requeue analysis',
                  fields: [{ name: 'scope', label: 'Scope', kind: 'select', options: [{ value: 'failed', label: 'Failed only' }, { value: 'all', label: 'All mentions' }], initial: 'failed' }, { name: 'limit', label: 'Limit', kind: 'int', initial: 100, hint: '1 to 1,000' }],
                  warning: (v) => (v.scope === 'all' ? 'Re-analysing all mentions makes new AI calls and costs money.' : undefined),
                  submit: 'Requeue',
                  success: (r) => `${plural(r.queued, 'mention')} queued`,
                  invalidates: ['analysis'],
                })
              }
            >
              Requeue analysis
            </Button>
          </div>
          <QueryState query={data} skeleton={<ListLoading />}>
            {(m) => (
              <div className="grid gap-4 xl:grid-cols-2">
                <Panel title="Sources">
                  <ul className="divide-y">
                    {m.sources.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-medium text-fg"><Icon icon={sourceInfo(s.connector_code).icon} size={16} />{sourceLabel(s.connector_code)}<Status value={s.status} /></p>
                          {s.status_message && <p className="text-label break-words text-fg-muted">{s.status_message}</p>}
                        </div>
                        <Switch hideLabel label={`${sourceLabel(s.connector_code)} enabled`} checked={s.enabled} onCheckedChange={(enabled) => dialog.open({ endpoint: 'setSource', id, sub: s.connector_code, base: { enabled }, title: `${enabled ? 'Turn on' : 'Turn off'} ${sourceLabel(s.connector_code)}?`, description: 'This changes collection for this workspace.', submit: enabled ? 'Turn on' : 'Turn off', destructive: !enabled, success: 'Source updated', invalidates: ['monitoring'] })} />
                      </li>
                    ))}
                  </ul>
                </Panel>
                <Panel title="Keywords">
                  {m.keywords.length ? <ul className="flex flex-wrap gap-2">{m.keywords.map((k) => <li key={k.id}><Badge tone="info">{k.phrase} · {label(k.kind)}{k.language ? ` · ${label(k.language)}` : ''}</Badge></li>)}</ul> : <p className="text-fg-muted">No keywords.</p>}
                </Panel>
                <Panel title="Alerts">
                  {m.alerts.length ? (
                    <ul className="divide-y">
                      {m.alerts.map((a) => (
                        <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                          <Cell main={a.name} sub={[label(a.kind), a.phrase, a.threshold !== null ? `Threshold ${a.threshold}` : null].filter(Boolean).join(' · ')} />
                          <Switch hideLabel label={`${a.name} enabled`} checked={a.enabled} onCheckedChange={(enabled) => dialog.open({ endpoint: 'setAlert', id, sub: a.id, base: { enabled }, title: `${enabled ? 'Turn on' : 'Turn off'} ${a.name}?`, description: 'This changes the alerts this workspace receives.', submit: enabled ? 'Turn on' : 'Turn off', destructive: !enabled, success: 'Alert updated', invalidates: ['monitoring'] })} />
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-fg-muted">No alerts.</p>}
                </Panel>
                <Panel title="Feeds and pages">
                  {!m.rssFeeds.length && !m.facebookPages.length && <p className="text-fg-muted">No RSS feeds or Facebook pages.</p>}
                  <ul className="divide-y">
                    {[...m.rssFeeds.map((f) => ({ id: f.id, name: f.title || f.url, url: f.url, enabled: f.enabled })), ...m.facebookPages.map((p) => ({ id: p.id, name: p.page_name || p.page_url, url: p.page_url, enabled: p.enabled }))].map((x) => (
                      <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                        <ExternalLinkTo href={x.url} className="min-w-0 break-all">{x.name}</ExternalLinkTo>
                        <YesNo value={x.enabled} yes="On" no="Off" />
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            )}
          </QueryState>
        </>
      )}
      {access.call('runs') && <Section title="Collection runs"><RunsTable organizationId={id} /></Section>}
      {access.call('competitors') && <Section title="Competitors"><CompetitorsTable organizationId={id} /></Section>}
      {dialog.element}
    </div>
  );
}

function Workspace({ d }: { d: Detail }) {
  const navigate = useNavigate();
  const access = useCan();
  const dialog = useDialog();
  const o = d.organization;
  const tabs = [
    { value: 'overview', label: 'Overview' },
    { value: 'members', label: 'Members', count: d.members.length },
    ...(access.call('invoices') ? [{ value: 'billing', label: 'Billing' }] : []),
    { value: 'usage', label: 'Usage' },
    ...(access.call('runs') || access.call('competitors') ? [{ value: 'monitoring', label: 'Monitoring' }] : []),
    ...(access.call('searchAudit') ? [{ value: 'activity', label: 'Activity' }] : []),
  ];
  const [tab, setTab] = useTab(tabs.map((t) => t.value));
  const edit = () =>
    dialog.open({
      endpoint: 'updateOrganization',
      id: o.id,
      title: 'Edit workspace',
      description: 'Profile fields are not shown here. Fill in only what you want to change.',
      changedOnly: true,
      fields: [
        { name: 'name', label: 'Name', initial: o.name },
        { name: 'countryCode', label: 'Country code', initial: o.country_code, hint: 'Two letters, for example NG' },
        { name: 'brandName', label: 'Brand name', optional: true },
        { name: 'website', label: 'Website', kind: 'url', optional: true, placeholder: 'https://' },
        { name: 'industry', label: 'Industry', optional: true },
        { name: 'timezone', label: 'Time zone', optional: true, placeholder: 'Africa/Lagos' },
        { name: 'autoMonthlyReports', label: 'Automatic monthly reports', kind: 'tri', placeholder: 'Leave unchanged' },
      ],
      transform: (b) => (typeof b.countryCode === 'string' ? { ...b, countryCode: b.countryCode.toUpperCase() } : b),
      submit: 'Save workspace',
      success: 'Workspace updated',
      invalidates: refresh,
    });

  return (
    <Page
      title={o.name}
      description={<span className="flex flex-wrap items-center gap-2"><Status value={o.status} />{o.slug}</span>}
      actions={
        access.call('updateOrganization') && (
          <>
            <Button variant="secondary" icon={Pencil} onClick={edit}>Edit</Button>
            <Dropdown
              trigger={<Button variant="secondary" iconRight={ChevronDown}>Actions</Button>}
              items={[
                o.status === 'suspended'
                  ? { label: 'Restore workspace', onSelect: () => dialog.open({ endpoint: 'restoreOrganization', id: o.id, title: `Restore ${o.name}?`, description: 'Members regain access to this workspace.', submit: 'Restore', emails: true, success: 'Workspace restored', invalidates: refresh }) }
                  : { label: 'Suspend workspace', danger: true, onSelect: () => dialog.open({ endpoint: 'suspendOrganization', id: o.id, title: `Suspend ${o.name}?`, description: 'Members lose access until it is restored.', fields: [{ ...reasonField, optional: true }], submit: 'Suspend', destructive: true, emails: true, success: 'Workspace suspended', invalidates: refresh }) },
                { label: 'Delete workspace', icon: Trash2, danger: true, onSelect: () => dialog.open({ endpoint: 'deleteOrganization', id: o.id, title: `Delete ${o.name}?`, description: 'This stops billing and permanently deletes the workspace and its data.', confirmText: o.slug, fields: [reasonField], submit: 'Delete workspace', destructive: true, emails: true, success: 'Workspace deleted', invalidates: ['searchOrganizations', 'organizations', 'subscriptions', 'metrics'], onDone: () => void navigate('/workspaces', { replace: true }) }) },
              ]}
            />
          </>
        )
      }
    >
      {o.status === 'suspended' && <Banner tone="warning" title="This workspace is suspended">Members cannot use it until it is restored.</Banner>}
      <Tabs label="Workspace sections" value={tab} onValueChange={setTab} tabs={tabs}>
        <TabPanel value="overview"><Overview d={d} /></TabPanel>
        <TabPanel value="members"><Members d={d} /></TabPanel>
        <TabPanel value="billing"><Billing o={o} /></TabPanel>
        <TabPanel value="usage"><Usage d={d} /></TabPanel>
        <TabPanel value="monitoring"><Monitoring id={o.id} /></TabPanel>
        <TabPanel value="activity"><AuditTable organizationId={o.id} /></TabPanel>
      </Tabs>
      {dialog.element}
    </Page>
  );
}

function SupportWorkspace({ id }: { id: string }) {
  const { grants, grant, remaining } = useGrant(id);
  const grantDialog = useGrantDialog();
  const dialog = useDialog();
  const detail = useEndpoint('organization', { id }, { enabled: !!grant, gcTime: 0 });
  const request = <Button onClick={() => grantDialog.request(id)}>Request access</Button>;
  return (
    <>
      <QueryState query={grants} skeleton={<PageSkeleton />}>
        {(list) =>
          !grant ? (
            <NoAccess description={list.some((g) => g.organization_id === id) ? 'Your support access to this workspace has ended. Request access again to continue.' : 'Request temporary support access to open this workspace.'} action={request} />
          ) : (
            <div className="flex flex-col gap-4">
              <GrantCountdown remaining={remaining} onRevoke={() => dialog.open({ endpoint: 'revokeGrant', id: grant.id, title: 'End your access?', description: 'The grant ends immediately.', submit: 'End access', destructive: true, success: 'Access ended', invalidates: ['grants'] })} />
              {isStatus(detail.error, 403) ? <NoAccess description={errorMessage(detail.error)} action={request} /> : <QueryState query={detail} skeleton={<PageSkeleton />}>{(d) => <Workspace d={d} />}</QueryState>}
            </div>
          )
        }
      </QueryState>
      {grantDialog.element}
      {dialog.element}
    </>
  );
}

function StaffWorkspace({ id }: { id: string }) {
  const detail = useEndpoint('organization', { id });
  return <QueryState query={detail} skeleton={<PageSkeleton />}>{(d) => <Workspace d={d} />}</QueryState>;
}

export function WorkspacePage() {
  const { id = '' } = useParams();
  const access = useCan();
  return (
    <>
      <BackLink to="/workspaces">Workspaces</BackLink>
      {access.role === 'support' ? <SupportWorkspace key={id} id={id} /> : <StaffWorkspace key={id} id={id} />}
    </>
  );
}
