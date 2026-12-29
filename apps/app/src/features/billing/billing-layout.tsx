import type { BillingConfig, Invoice, Subscription } from '@mdt/api';
import { Badge, Banner, type StatusTone } from '@mdt/ui';
import { CreditCard } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEndpoint } from '../../api/hooks';
import { SectionNav } from '../../components/section-nav';
import { PageHeader, useTitle } from '../../components/states';
import { normaliseBrand } from '../../lib/errors';
import { useCan } from '../../permissions/gate';
import { billingItems, type NavItem } from '../../shell/navigation';

const tabs: NavItem[] = [{ path: '/billing', label: 'Overview', icon: CreditCard }, ...billingItems];

export const useBillingConfig = () => useEndpoint('billingConfig', {}, { staleTime: 5 * 60_000 });

export function useBillingAccess() {
  const config = useBillingConfig();
  const manager = useCan()('billing.manage');
  const configured = !!config.data?.configured;
  return { config, manager, configured, canBuy: manager && configured, paystack: config.data?.provider === 'paystack' };
}

export function BillingLayout({ title, description, actions, children }: { title: string; description: string; actions?: ReactNode; children: ReactNode }) {
  useTitle(title === 'Billing' ? title : `${title} · Billing`);
  const { config, manager } = useBillingAccess();
  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={title}
        description={description}
        actions={
          <>
            {config.data?.mode === 'test' && (
              <span className="flex items-center">
                <Badge tone="warning">Test mode</Badge>
              </span>
            )}
            {actions}
          </>
        }
      />
      <SectionNav id="billing" label="Billing" items={tabs} />
      {!manager && (
        <Banner tone="neutral" className="mb-5">
          You can view billing. Only workspace owners and admins can make changes.
        </Banner>
      )}
      <div className="flex flex-col gap-6">{children}</div>
    </>
  );
}

export function PaymentUnavailable({ config }: { config: BillingConfig | undefined }) {
  if (!config || config.configured) return null;
  return (
    <Banner tone="warning" title="Payments are unavailable right now">
      Purchases are switched off for the moment. Please try again later.
    </Banner>
  );
}

export function subscriptionStatus(sub: Subscription): { label: string; tone: StatusTone } {
  switch (sub.status) {
    case 'trialing':
      return { label: 'Trial', tone: 'info' };
    case 'active':
      return sub.cancel_at_period_end ? { label: 'Ending', tone: 'warning' } : { label: 'Active', tone: 'positive' };
    case 'past_due':
      return { label: 'Payment due', tone: 'negative' };
    case 'canceled':
      return { label: 'Cancelled', tone: 'pending' };
    default:
      return { label: 'Expired', tone: 'pending' };
  }
}

export const invoiceStatuses: Record<Invoice['status'], { label: string; tone: StatusTone }> = {
  paid: { label: 'Paid', tone: 'positive' },
  open: { label: 'Unpaid', tone: 'warning' },
  draft: { label: 'Draft', tone: 'pending' },
  void: { label: 'Void', tone: 'pending' },
};

export const invoiceKinds: Record<Invoice['kind'], string> = {
  subscription: 'Plan payment',
  renewal: 'Plan renewal',
  addon: 'Add-on',
  manual: 'Payment',
};

export const invoiceTitle = (invoice: Pick<Invoice, 'kind' | 'description'>) => (invoice.description ? normaliseBrand(invoice.description) : invoiceKinds[invoice.kind]);

export function InvoiceBadge({ status }: { status: Invoice['status'] }) {
  const s = invoiceStatuses[status] ?? invoiceStatuses.draft;
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
