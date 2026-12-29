import { planCodes } from '@mdt/api/platform';
import { Button, ListSkeleton, SkeletonBlock } from '@mdt/ui';
import { Ban, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useEndpoint, type Row } from '../../api/hooks';
import { AdminTable, scoped, type Cols } from '../../components/admin-table';
import { useDialog, type FieldSpec, type Values } from '../../components/form';
import { Cell, DetailDrawer, Facts, OpenButton, OrgLink, RowMenu, Section, Status, YesNo } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { date, formatNumber, label, naira, options, plural, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';

type Coupon = Row<'coupons'>;
const discount = (c: Coupon) => (c.discount_type === 'percent' ? `${c.discount_value}%` : naira(c.discount_value));

function couponFields(c?: Coupon): FieldSpec[] {
  return [
    ...(c ? [] : [{ name: 'code', label: 'Code', hint: '3 to 40 letters, numbers, - or _' }]),
    { name: 'description', label: 'Description', optional: true, keepEmpty: !!c, initial: c?.description, wide: true },
    { name: 'discountType', label: 'Discount type', kind: 'select', options: [{ value: 'percent', label: 'Percent' }, { value: 'amount', label: 'Fixed amount' }], initial: c?.discount_type ?? 'percent' },
    { name: 'discountValue', label: 'Percent off', kind: 'int', hint: '1 to 100', initial: c?.discount_type === 'percent' ? c.discount_value : undefined, show: (v) => v.discountType !== 'amount' },
    { name: 'amountKobo', maps: 'discountValue', label: 'Amount off', kind: 'money', initial: c?.discount_type === 'amount' ? c.discount_value : undefined, show: (v) => v.discountType === 'amount' },
    { name: 'duration', label: 'Duration', kind: 'select', options: options(['once', 'forever']), initial: c?.duration ?? 'once' },
    { name: 'appliesTo', label: 'Applies to', kind: 'select', options: options(['all', 'plans', 'addons']), initial: c?.applies_to ?? 'all' },
    { name: 'planCodes', label: 'Plans', kind: 'multi', options: options(planCodes), hint: 'Leave all unselected to cover every plan.', initial: c?.plan_codes ?? [] },
    { name: 'maxRedemptions', label: 'Maximum redemptions', kind: 'int', optional: true, nullable: true, initial: c?.max_redemptions },
    { name: 'expiresAt', label: 'Expires', kind: 'datetime', optional: true, nullable: true, initial: c?.expires_at },
    { name: 'firstPurchaseOnly', label: 'First purchase only', kind: 'switch', initial: c?.first_purchase_only ?? false },
    { name: 'enabled', label: 'Enabled', kind: 'switch', initial: c?.enabled ?? true },
  ];
}

/** Maps the two discount inputs onto discountValue. */
export function couponBody(body: Record<string, unknown>, values: Values, editing: boolean) {
  const { amountKobo, ...rest } = body;
  const out: Record<string, unknown> = { ...rest };
  if (values.discountType === 'amount') {
    delete out.discountValue;
    if (amountKobo !== undefined) out.discountValue = amountKobo;
  }
  if (editing && ('discountType' in out || 'discountValue' in out)) {
    out.discountType = values.discountType;
    if (out.discountValue === undefined) {
      const raw = values.discountType === 'amount' ? values.amountKobo : values.discountValue;
      const n = Number(raw);
      out.discountValue = raw ? (values.discountType === 'amount' ? Math.round(n * 100) : n) : undefined;
    }
  }
  return out;
}

function Redemptions({ id }: { id: string }) {
  const list = useEndpoint('redemptions', { id });
  return (
    <QueryState query={list} compact skeleton={<SkeletonBlock><ListSkeleton rows={3} /></SkeletonBlock>}>
      {(rows) =>
        rows.length ? (
          <ul className="divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Cell main={<OrgLink id={r.organization_id} name={r.organization_name} />} sub={when(r.created_at)} />
                <span className="tabular">{naira(r.discount_kobo)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-fg-muted">Not redeemed yet.</p>
        )
      }
    </QueryState>
  );
}

export function CouponsPage() {
  const access = useCan();
  const dialog = useDialog();
  const [open, setOpen] = useState<Coupon | null>(null);
  return (
    <Page
      title="Coupons"
      description="Discount codes for plans and add-ons."
      actions={access.call('createCoupon') && <Button icon={Plus} onClick={() => dialog.open({ endpoint: 'createCoupon', title: 'New coupon', fields: couponFields(), transform: (b, v) => couponBody(b, v, false), submit: 'Create coupon', success: 'Coupon created', invalidates: ['coupons'] })}>New coupon</Button>}
    >
      <AdminTable
        endpoint="coupons"
        caption="Coupons"
        search="Search coupons"
        onRowClick={setOpen}
        empty="No coupons"
        columns={[
          { id: 'code', header: 'Code', cell: (c) => <Cell main={<OpenButton onClick={() => setOpen(c)}>{c.code}</OpenButton>} sub={c.description} /> },
          { id: 'discount', header: 'Discount', cell: (c) => <Cell main={discount(c)} sub={label(c.duration)} /> },
          { id: 'applies', header: 'Applies to', hideBelow: 'lg', cell: (c) => label(c.applies_to) },
          { id: 'used', header: 'Redemptions', align: 'right', hideBelow: 'md', cell: (c) => `${formatNumber(c.redemptions)}${c.max_redemptions ? ` / ${formatNumber(c.max_redemptions)}` : ''}` },
          { id: 'saved', header: 'Discounted', align: 'right', hideBelow: 'lg', cell: (c) => naira(c.discounted_kobo) },
          { id: 'status', header: 'Status', cell: (c) => <YesNo value={c.enabled} yes="Enabled" no="Disabled" /> },
          {
            id: 'actions',
            header: 'Actions',
            align: 'right',
            cell: (c) =>
              access.call('updateCoupon') && (
                <RowMenu
                  label={c.code}
                  items={[
                    { label: 'Edit', icon: Pencil, onSelect: () => dialog.open({ endpoint: 'updateCoupon', id: c.id, title: `Edit ${c.code}`, changedOnly: true, fields: couponFields(c), transform: (b, v) => couponBody(b, v, true), submit: 'Save coupon', success: 'Coupon updated', invalidates: ['coupons'] }) },
                    c.enabled && { label: 'Disable', icon: Ban, danger: true, onSelect: () => dialog.open({ endpoint: 'disableCoupon', id: c.id, title: `Disable ${c.code}?`, description: 'Customers can no longer redeem this coupon.', submit: 'Disable', destructive: true, success: 'Coupon disabled', invalidates: ['coupons'] }) },
                  ]}
                />
              ),
          },
        ]}
      />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={open.code} description={open.description || undefined}>
          <Facts
            items={[
              ['Discount', discount(open)],
              ['Duration', label(open.duration)],
              ['Applies to', label(open.applies_to)],
              ['Plans', open.plan_codes.length ? open.plan_codes.map(label).join(', ') : 'Every plan'],
              ['Redemptions', `${formatNumber(open.redemptions)}${open.max_redemptions ? ` of ${formatNumber(open.max_redemptions)}` : ''}`],
              ['Total discounted', naira(open.discounted_kobo)],
              ['First purchase only', open.first_purchase_only ? 'Yes' : 'No'],
              ['Expires', when(open.expires_at)],
              ['Created', when(open.created_at)],
              ['Status', <YesNo key="e" value={open.enabled} yes="Enabled" no="Disabled" />],
            ]}
          />
          <div>
            <h3 className="mb-2 font-semibold text-fg">Redemptions</h3>
            <Redemptions id={open.id} />
          </div>
        </DetailDrawer>
      )}
      {dialog.element}
    </Page>
  );
}

export function ReferralsTable({ organizationId }: { organizationId?: string }) {
  const access = useCan();
  const dialog = useDialog();
  return (
    <>
      <AdminTable
        endpoint="referrals"
        caption="Referrals"
        statuses={options(['pending', 'rewarded', 'rejected'])}
        empty="No referrals"
        {...scoped(organizationId, 'ref')}
        columns={[
          { id: 'from', header: 'Referrer', cell: (r) => <OrgLink id={r.referrer_organization_id} name={r.referrer_name} /> },
          { id: 'to', header: 'Referred', cell: (r) => <OrgLink id={r.referred_organization_id} name={r.referred_name} /> },
          { id: 'status', header: 'Status', cell: (r) => <Status value={r.status} /> },
          { id: 'rewarded', header: 'Rewarded', hideBelow: 'lg', cell: (r) => date(r.rewarded_at) },
          { id: 'created', header: 'Created', hideBelow: 'md', cell: (r) => date(r.created_at) },
          {
            id: 'actions',
            header: 'Actions',
            align: 'right',
            cell: (r) =>
              r.status !== 'rejected' && access.call('rejectReferral') && (
                <Button size="sm" variant="ghost" onClick={() => dialog.open({ endpoint: 'rejectReferral', id: r.id, title: 'Reject this referral?', description: 'Unused rewards from this referral are also voided.', submit: 'Reject referral', destructive: true, emails: true, success: 'Referral rejected', invalidates: ['referrals', 'rewards', 'commerceOverview'] })}>
                  Reject
                </Button>
              ),
          },
        ]}
      />
      {dialog.element}
    </>
  );
}

export function RewardsTable({ organizationId }: { organizationId?: string }) {
  const access = useCan();
  const dialog = useDialog();
  const columns: Cols<'rewards'> = [
    { id: 'months', header: 'Reward', cell: (r) => <Cell main={`${plural(r.months, 'month')} free`} sub={r.last_error ?? (r.referral_id ? 'From a referral' : 'Granted')} /> },
    ...(organizationId ? [] : [{ id: 'org', header: 'Workspace', cell: (r: Row<'rewards'>) => <OrgLink id={r.organization_id} name={r.organization_name} /> }]),
    { id: 'status', header: 'Status', cell: (r) => <Status value={r.status} /> },
    { id: 'applied', header: 'Applied', hideBelow: 'lg', cell: (r) => date(r.applied_at) },
    { id: 'created', header: 'Created', hideBelow: 'md', cell: (r) => date(r.created_at) },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (r) =>
        (r.status === 'available' || r.status === 'applying') && access.call('voidReward') && (
          <Button size="sm" variant="ghost" onClick={() => dialog.open({ endpoint: 'voidReward', id: r.id, title: 'Void this reward?', description: 'The workspace will not receive this free time.', submit: 'Void reward', destructive: true, emails: true, success: 'Reward voided', invalidates: ['rewards', 'commerceOverview'] })}>
            Void
          </Button>
        ),
    },
  ];
  return (
    <>
      <AdminTable endpoint="rewards" caption="Rewards" statuses={options(['available', 'applying', 'applied', 'void'])} columns={columns} empty="No rewards" {...scoped(organizationId, 'rew')} />
      {dialog.element}
    </>
  );
}

export function ReferralsPage() {
  return (
    <Page title="Referrals" description="Referrals between workspaces and the rewards they earn.">
      <Section title="Referrals"><ReferralsTable /></Section>
      <Section title="Rewards"><RewardsTable /></Section>
    </Page>
  );
}
