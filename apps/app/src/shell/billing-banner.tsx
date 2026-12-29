import type { Subscription } from '@mdt/api';
import { Banner, Button, formatDate, type Tone } from '@mdt/ui';
import { Link } from 'react-router';
import { useCan } from '../permissions/gate';

export interface BillingNotice {
  tone: Tone;
  title: string;
  body: string;
  action: string;
  to: string;
}

export function billingNotice(sub: Subscription, timeZone = 'Africa/Lagos', now = Date.now()): BillingNotice | null {
  switch (sub.status) {
    case 'trialing': {
      const days = sub.trial_ends_at ? Math.max(0, Math.ceil((new Date(sub.trial_ends_at).getTime() - now) / 86_400_000)) : null;
      const title = days === null ? 'You are on a free trial' : days === 0 ? 'Your trial ends today' : `${days} ${days === 1 ? 'day' : 'days'} left in your trial`;
      return { tone: days !== null && days <= 3 ? 'warning' : 'info', title, body: 'Choose a plan to keep monitoring running.', action: 'Choose a plan', to: '/billing' };
    }
    case 'past_due':
      return { tone: 'error', title: 'Your last payment failed', body: 'Update your payment method to keep monitoring.', action: 'Update payment method', to: '/billing?action=update-payment' };
    case 'active':
      return sub.cancel_at_period_end
        ? {
            tone: 'warning',
            title: sub.current_period_end ? `Your plan ends on ${formatDate(sub.current_period_end, timeZone)}` : 'Your plan is ending',
            body: 'Renew to keep monitoring after that date.',
            action: 'Renew plan',
            to: '/billing',
          }
        : null;
    case 'expired':
    case 'canceled':
      return { tone: 'warning', title: 'Monitoring is paused', body: 'Your records are still here to read. Renew your plan to start searching again.', action: 'Renew plan', to: '/billing' };
    default:
      return null;
  }
}

export function BillingBanner({ subscription, timeZone }: { subscription: Subscription | undefined; timeZone?: string }) {
  const can = useCan();
  const notice = subscription && billingNotice(subscription, timeZone);
  if (!notice) return null;
  const manager = can('billing.manage');
  return (
    <Banner
      tone={notice.tone}
      title={notice.title}
      className="mb-6"
      action={
        <Button asChild variant="secondary" size="sm">
          <Link to={manager ? notice.to : '/billing'}>{manager ? notice.action : 'View billing'}</Link>
        </Button>
      }
    >
      {manager ? notice.body : `${notice.body} A workspace owner or admin can take care of this.`}
    </Banner>
  );
}
