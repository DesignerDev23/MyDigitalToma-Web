import { connectorCodes, quotaMetrics } from '@mdt/api/platform';
import { Badge, Button } from '@mdt/ui';
import { Pencil, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useEndpoint, type Row } from '../../api/hooks';
import { AdminTable, scoped, type Cols } from '../../components/admin-table';
import { useDialog, type FieldSpec } from '../../components/form';
import { CardsLoading, Cell, DetailDrawer, Facts, OpenButton, OrgLink, Panel, RowMenu, Section, Status, YesNo } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { date, formatNumber, label, naira, options, plural, sourceLabel, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';

type Dialog = ReturnType<typeof useDialog>;

export function syncPlans(dialog: Dialog, title = 'Sync Paystack plans?') {
  dialog.open({
    endpoint: 'syncPlans',
    title,
    description: 'Creates or updates the Paystack plans that match current prices. This can take a minute.',
    submit: 'Sync plans',
    success: (list) => `${plural(list.length, 'plan')} synced with Paystack`,
    invalidates: ['billingOverview'],
  });
}

type Plan = Row<'plans'>;
const planLimits: Array<[string, keyof Plan, string]> = [
  ['monthlyMentions', 'monthly_mentions', 'Monthly mentions'],
  ['searchWords', 'search_words', 'Search words'],
  ['seats', 'seats', 'Seats'],
  ['checkFrequencyMinutes', 'check_frequency_minutes', 'Check frequency (minutes)'],
  ['smartSearchesPerMonth', 'smart_searches_per_month', 'Smart searches per month'],
  ['aiBriefingsPerMonth', 'ai_briefings_per_month', 'AI briefings per month'],
  ['exportsPerMonth', 'exports_per_month', 'Exports per month'],
  ['historyRetentionDays', 'history_retention_days', 'History retention (days)'],
  ['competitors', 'competitors', 'Competitors'],
];

export function PlansPage() {
  const plans = useEndpoint('plans');
  const access = useCan();
  const dialog = useDialog();
  const sync = useDialog();
  const edit = (p: Plan) => {
    const sources = [...new Set([...connectorCodes, ...p.allowed_sources])].map((c) => ({ value: c, label: sourceLabel(c) }));
    dialog.open({
      endpoint: 'updatePlan',
      id: p.id,
      title: `Edit ${p.name}`,
      description: 'Changes apply to every workspace on this plan.',
      changedOnly: true,
      fields: [
        { name: 'name', label: 'Name', initial: p.name },
        { name: 'monthlyPriceKobo', label: 'Monthly price', kind: 'money', initial: p.monthly_price_kobo },
        { name: 'description', label: 'Description', kind: 'textarea', initial: p.description },
        ...planLimits.map(([name, key, text]): FieldSpec => ({ name, label: text, kind: 'int', initial: p[key] })),
        { name: 'allowedSources', label: 'Allowed sources', kind: 'multi', options: sources, initial: p.allowed_sources },
        { name: 'isPublic', label: 'Public', hint: 'Shown to customers on the pricing page.', kind: 'switch', initial: p.is_public },
      ],
      submit: 'Save plan',
      success: 'Plan updated',
      invalidates: ['plans', 'billingOverview', 'subscriptions'],
      onDone: (_, body) => {
        if (body.monthlyPriceKobo !== undefined && access.call('syncPlans')) syncPlans(sync, 'Sync the new price with Paystack?');
      },
    });
  };
  return (
    <Page title="Plans" description="Pricing and allowances for each plan." actions={access.call('syncPlans') && <Button variant="secondary" icon={RefreshCw} onClick={() => syncPlans(sync)}>Sync Paystack plans</Button>}>
      <QueryState query={plans} skeleton={<CardsLoading count={3} className="h-80" />}>
        {(list) => (
          <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {list.map((p) => (
              <Panel key={p.id} title={p.name} description={p.description} action={access.call('updatePlan') && <Button size="sm" variant="secondary" icon={Pencil} aria-label={`Edit ${p.name}`} onClick={() => edit(p)}>Edit</Button>}>
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <p className="mr-auto font-display text-metric font-semibold text-fg">{naira(p.monthly_price_kobo)}<span className="text-label font-normal text-fg-muted"> /month</span></p>
                  <YesNo value={p.is_public} yes="Public" no="Hidden" />
                  <Badge tone="info">{plural(p.subscribers, 'subscriber')}</Badge>
                </div>
                <Facts items={planLimits.map(([, key, text]) => [text, formatNumber(p[key] as number)])} />
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {p.allowed_sources.map((s) => <Badge key={s} tone="info">{sourceLabel(s)}</Badge>)}
                </div>
                <p className="mt-4 text-label text-fg-muted">Updated {when(p.updated_at)}</p>
              </Panel>
            ))}
          </div>
        )}
      </QueryState>
      {dialog.element}
      {sync.element}
    </Page>
  );
}

type Pack = Row<'packs'>;
function packFields(p?: Pack): FieldSpec[] {
  return [
    ...(p ? [] : [{ name: 'code', label: 'Code', hint: 'Lowercase letters, numbers and hyphens.' }]),
    { name: 'name', label: 'Name', initial: p?.name },
    { name: 'description', label: 'Description', kind: 'textarea', initial: p?.description },
    { name: 'metric', label: 'Metric', kind: 'select', options: options(quotaMetrics), initial: p?.metric },
    { name: 'quantity', label: 'Quantity', kind: 'int', initial: p?.quantity },
    { name: 'priceKobo', label: 'Price', kind: 'money', initial: p?.price_kobo },
    { name: 'billingType', label: 'Billing type', kind: 'select', options: options(['one_time', 'monthly']), initial: p?.billing_type ?? 'one_time' },
    { name: 'durationDays', label: 'Duration (days)', kind: 'int', initial: p?.duration_days ?? 30 },
    { name: 'isPublic', label: 'Public', hint: 'Customers can buy public packs.', kind: 'switch', initial: p?.is_public ?? true },
  ];
}

export function AddonsTable({ organizationId }: { organizationId?: string }) {
  const access = useCan();
  const dialog = useDialog();
  const [open, setOpen] = useState<Row<'addons'> | null>(null);
  const columns: Cols<'addons'> = [
    { id: 'name', header: 'Add-on', cell: (a) => <Cell main={<OpenButton onClick={() => setOpen(a)}>{a.name}</OpenButton>} sub={`${formatNumber(a.quantity)} ${label(a.metric).toLowerCase()}`} /> },
    ...(organizationId ? [] : [{ id: 'org', header: 'Workspace', cell: (a: Row<'addons'>) => <OrgLink id={a.organization_id} name={a.organization_name} /> }]),
    { id: 'status', header: 'Status', cell: (a) => <span className="flex flex-wrap gap-1"><Status value={a.status} />{a.complimentary && <Badge tone="info">Free</Badge>}</span> },
    { id: 'ends', header: 'Ends', hideBelow: 'md', cell: (a) => date(a.ends_at) },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (a) =>
        a.status === 'active' && access.call('revokeAddon') && (
          <Button size="sm" variant="ghost" onClick={() => dialog.open({ endpoint: 'revokeAddon', id: a.id, title: `Revoke ${a.name}?`, description: 'The allowance stops applying immediately.', submit: 'Revoke add-on', destructive: true, emails: true, success: 'Add-on revoked', invalidates: ['addons', 'packs', 'commerceOverview'] })}>
            Revoke
          </Button>
        ),
    },
  ];
  return (
    <>
      <AdminTable endpoint="addons" caption="Workspace add-ons" statuses={options(['active', 'expired', 'revoked'])} columns={columns} onRowClick={setOpen} empty="No add-ons" {...scoped(organizationId, 'add')} />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={open.name} description={open.code}>
          <Facts
            items={[
              ['Workspace', <OrgLink key="o" id={open.organization_id} name={open.organization_name} />],
              ['Status', <Status key="s" value={open.status} />],
              ['Metric', label(open.metric)],
              ['Quantity', formatNumber(open.quantity)],
              ['Units', formatNumber(open.units)],
              ['Billing type', label(open.billing_type)],
              ['Renewal price', open.renewal_price_kobo === null ? null : naira(open.renewal_price_kobo)],
              ['Auto-renew', open.auto_renew ? 'On' : 'Off'],
              ['Starts', when(open.starts_at)],
              ['Ends', when(open.ends_at)],
              ['Renewal attempts', formatNumber(open.renewal_attempts)],
              ['Last renewal attempt', when(open.last_renewal_attempt_at)],
              ['Complimentary', open.complimentary ? 'Yes' : 'No'],
            ]}
          />
        </DetailDrawer>
      )}
      {dialog.element}
    </>
  );
}

export function AddonsPage() {
  const access = useCan();
  const dialog = useDialog();
  return (
    <Page
      title="Add-ons"
      description="Add-on packs and the add-ons workspaces hold."
      actions={access.call('createPack') && <Button icon={Plus} onClick={() => dialog.open({ endpoint: 'createPack', title: 'New add-on pack', fields: packFields(), submit: 'Create pack', success: 'Pack created', invalidates: ['packs'] })}>New pack</Button>}
    >
      <Section title="Packs">
        <AdminTable
          endpoint="packs"
          caption="Add-on packs"
          empty="No add-on packs"
          columns={[
            { id: 'name', header: 'Pack', cell: (p) => <Cell main={p.name} sub={p.code} /> },
            { id: 'metric', header: 'Allowance', hideBelow: 'md', cell: (p) => `${formatNumber(p.quantity)} ${label(p.metric).toLowerCase()}` },
            { id: 'price', header: 'Price', align: 'right', cell: (p) => <Cell main={naira(p.price_kobo)} sub={label(p.billing_type)} /> },
            { id: 'duration', header: 'Duration', hideBelow: 'lg', cell: (p) => (p.duration_days ? plural(p.duration_days, 'day') : '—') },
            { id: 'active', header: 'Active', align: 'right', hideBelow: 'md', cell: (p) => formatNumber(p.active_count) },
            { id: 'public', header: 'Visibility', cell: (p) => <YesNo value={p.is_public} yes="Public" no="Hidden" /> },
            {
              id: 'actions',
              header: 'Actions',
              align: 'right',
              cell: (p) =>
                access.call('updatePack') && (
                  <RowMenu
                    label={p.name}
                    items={[
                      { label: 'Edit', icon: Pencil, onSelect: () => dialog.open({ endpoint: 'updatePack', id: p.id, title: `Edit ${p.name}`, changedOnly: true, fields: packFields(p), submit: 'Save pack', success: 'Pack updated', invalidates: ['packs'] }) },
                      { label: p.is_public ? 'Hide' : 'Show', onSelect: () => dialog.open({ endpoint: 'updatePack', id: p.id, base: { isPublic: !p.is_public }, title: `${p.is_public ? 'Hide' : 'Show'} ${p.name}?`, description: p.is_public ? 'Customers will no longer see this pack.' : 'Customers will be able to buy this pack.', submit: p.is_public ? 'Hide pack' : 'Show pack', success: 'Pack updated', invalidates: ['packs'] }) },
                    ]}
                  />
                ),
            },
          ]}
        />
      </Section>
      <Section title="Workspace add-ons">
        <AddonsTable />
      </Section>
      {dialog.element}
    </Page>
  );
}
