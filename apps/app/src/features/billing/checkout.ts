import { planCodes, type CheckoutInput, type CheckoutResult, type EndpointName, type Metric, type Plan, type PlanCode, type Subscription } from '@mdt/api';
import { formatNumber, useToast } from '@mdt/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAction, useSubscription } from '../../api/actions';
import { normaliseBrand } from '../../lib/errors';
import { frequencyLabel, plural } from '../../lib/labels';
import { keys, readStored, store } from '../../lib/storage';
import { useWorkspace } from '../../session/session-provider';

export const billingReads: EndpointName[] = ['subscription', 'usage', 'invoices', 'invoice', 'addons', 'referrals', 'competitors', 'sources'];

const taglines: Record<string, string> = {
  starter: 'For a brand that wants its coverage in one place.',
  growth: 'For teams that follow more conversations and act on them.',
  enterprise: 'For organisations monitoring across many topics and people.',
};

export function planTagline(plan: Plan) {
  const text = plan.description?.trim();
  return !text || /dummy/i.test(text) ? (taglines[plan.code] ?? 'Media monitoring for your team.') : normaliseBrand(text);
}

export function planFeatures(plan: Plan) {
  const feature = (n: number, label: string, missing: string) => (n > 0 ? { label } : { label: missing, included: false });
  return [
    { label: `${formatNumber(plan.monthly_mentions)} mentions a month` },
    { label: plural(plan.search_words, 'search word') },
    { label: plural(plan.seats, 'team seat') },
    { label: `Searches ${frequencyLabel(plan.check_frequency_minutes)}` },
    feature(plan.competitors, plural(plan.competitors, 'competitor'), 'Competitor tracking'),
    feature(plan.smart_searches_per_month, `${plural(plan.smart_searches_per_month, 'smart search', 'smart searches')} a month`, 'Smart search'),
    feature(plan.ai_briefings_per_month, `${plural(plan.ai_briefings_per_month, 'AI briefing')} a month`, 'AI briefings'),
    feature(plan.exports_per_month, `${plural(plan.exports_per_month, 'export')} a month`, 'Exports'),
  ];
}

export const metricLabels: Record<Metric, { label: string; one: string; many: string }> = {
  monthly_mentions: { label: 'Mentions', one: 'mention', many: 'mentions' },
  search_words: { label: 'Search words', one: 'search word', many: 'search words' },
  seats: { label: 'Team seats', one: 'seat', many: 'seats' },
  smart_searches: { label: 'Smart searches', one: 'smart search', many: 'smart searches' },
  ai_briefings: { label: 'AI briefings', one: 'AI briefing', many: 'AI briefings' },
  exports: { label: 'Exports', one: 'export', many: 'exports' },
  competitors: { label: 'Competitors', one: 'competitor', many: 'competitors' },
};
export const metricAmount = (metric: Metric, n: number) => {
  const m = metricLabels[metric];
  return m ? plural(n, m.one, m.many) : formatNumber(n);
};

export const toPlanCode = (code: string): PlanCode | undefined => planCodes.find((c) => c === code);

/** Whether this plan is the one currently being paid for and renewing. */
export const isCurrentPlan = (sub: Subscription | undefined, code: string) => sub?.status === 'active' && sub.plan_code === code && !sub.cancel_at_period_end && sub.provider !== 'manual';

export interface PendingCheckout {
  reference: string;
  organizationId: string;
  planCode?: string;
  addon?: boolean;
}

export function readCheckout(): PendingCheckout | null {
  try {
    const value = JSON.parse(readStored(keys.checkout) ?? 'null') as PendingCheckout | null;
    return value?.reference && value.organizationId ? value : null;
  } catch {
    return null;
  }
}
export const clearCheckout = () => store(keys.checkout, null);

export function paystackUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'paystack.com' || url.hostname.endsWith('.paystack.com')) ? url.href : null;
  } catch {
    return null;
  }
}

/** Only Paystack and the local stub checkout may be followed. */
export function checkoutTarget(result: CheckoutResult): { external: string } | { internal: string } | null {
  if (!result.checkoutUrl) return null;
  if (result.provider === 'stub') {
    try {
      const url = new URL(result.checkoutUrl, window.location.origin);
      return url.pathname === '/billing/stub/checkout' ? { internal: url.pathname + url.search } : null;
    } catch {
      return null;
    }
  }
  const external = paystackUrl(result.checkoutUrl);
  return external ? { external } : null;
}

/** Sends the browser to checkout, or reports an instantly activated purchase. */
export function useCheckoutRedirect(options: { beforeLeave?: () => Promise<boolean>; onActivated?: () => void } = {}) {
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<string>();

  const follow = async (result: CheckoutResult, planCode?: string) => {
    setProblem(undefined);
    const addon = !!result.invoiceId;
    if (result.activated) {
      if (addon) toast.success('Add-on activated', 'Your coupon covered the full price.');
      else toast.success('Your plan is active', 'Your coupon covered the full price, so this plan will not renew automatically.');
      options.onActivated?.();
      return;
    }
    const target = checkoutTarget(result);
    if (!target) return setProblem('Checkout could not be opened. Please try again.');
    store(keys.checkout, JSON.stringify({ reference: result.reference ?? result.sessionId, organizationId: workspace.id, planCode, addon } satisfies PendingCheckout));
    setLeaving(true);
    if (options.beforeLeave && !(await options.beforeLeave())) return setLeaving(false);
    if ('internal' in target) void navigate(target.internal);
    else window.location.assign(target.external);
  };
  return { follow, leaving, problem };
}

export function useCheckout(beforeLeave?: () => Promise<boolean>, onActivated?: () => void) {
  const subscription = useSubscription();
  const redirect = useCheckoutRedirect({ beforeLeave, onActivated });
  const paid = subscription.data?.status === 'active' || subscription.data?.status === 'past_due';
  const options = { invalidates: billingReads, inline: true, onSuccess: (r: CheckoutResult, args: { body?: CheckoutInput }) => void redirect.follow(r, args.body?.planCode) };
  const checkout = useAction('checkout', options);
  const change = useAction('changePlan', options);
  const action = paid ? change : checkout;
  return {
    start: (planCode: PlanCode, extra: Omit<CheckoutInput, 'planCode'> = {}) => action.run({ body: { planCode, ...extra } }),
    pending: action.pending || redirect.leaving,
    code: action.variables?.body?.planCode,
    error: redirect.problem ?? action.message,
    paid,
  };
}
