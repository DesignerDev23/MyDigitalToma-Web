import { Badge, Banner, Button, Card, StateView, UsageMeter, usageTone } from '@mdt/ui';
import { TextLink } from '@mdt/ui/app';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useCredits, type CreditMetric } from '../api/actions';
import { statusOf } from '../lib/labels';
import { useCan } from '../permissions/gate';

export { BackLink, CardsLoading, ChartLoading, Confirm, Details, ExternalLinkTo, Fact, FilterSelect, ListLoading, Panel, saveBlob, TextLink, useConfirm, useCopy, useInView, useNow, Waiting } from '@mdt/ui/app';

export function RunBadge({ status }: { status: string }) {
  const s = statusOf(status);
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function UpgradeLink({ to = '/billing', children = 'See plans', variant = 'primary' }: { to?: string; children?: ReactNode; variant?: 'primary' | 'secondary' }) {
  return (
    <Button asChild variant={variant}>
      <Link to={to}>{children}</Link>
    </Button>
  );
}

export function LockedFeature({ title, description, addons = true }: { title: string; description: string; addons?: boolean }) {
  const manager = useCan()('billing.manage');
  return (
    <Card>
      <StateView
        kind="locked"
        title={title}
        description={manager ? description : `${description} Ask a workspace owner or admin to change the plan.`}
        action={
          <>
            <UpgradeLink>{manager ? 'See plans' : 'View billing'}</UpgradeLink>
            {addons && (
              <UpgradeLink to="/billing/addons" variant="secondary">
                Add-on packs
              </UpgradeLink>
            )}
          </>
        }
      />
    </Card>
  );
}

export function Credits({ metric, label, className }: { metric: CreditMetric; label: string; className?: string }) {
  const c = useCredits(metric);
  const low = c.limit !== undefined && usageTone(c.used, c.limit) !== 'ok';
  return (
    <UsageMeter
      className={className}
      label={label}
      used={c.used}
      limit={c.limit ?? 0}
      loading={c.usage.isPending}
      error={c.usage.error && !c.usage.data ? 'Usage did not load' : undefined}
      action={low ? <TextLink to="/billing/addons">Get more</TextLink> : undefined}
    />
  );
}

export function PausedNote({ children }: { children: ReactNode }) {
  return (
    <Banner tone="warning" className="mb-5" action={<UpgradeLink variant="secondary">View billing</UpgradeLink>}>
      {children}
    </Banner>
  );
}
