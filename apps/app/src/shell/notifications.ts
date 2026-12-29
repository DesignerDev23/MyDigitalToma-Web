import { isUuid, type AppNotification } from '@mdt/api';
import { BellRing, CreditCard, FileText, Gauge, Info, Megaphone, Package, type LucideIcon } from 'lucide-react';
import { routes } from '../route-table';

const known = (path: string) => routes.some((route) => route.pattern.test(path));

/** Keeps only the path and query of a backend link, and only for routes this app has. */
export function internalPath(url: unknown): string | null {
  if (typeof url !== 'string' || !url) return null;
  try {
    const parsed = new URL(url, 'https://placeholder.invalid');
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    return known(path) ? `${path}${parsed.search}` : null;
  } catch {
    return null;
  }
}

const idOf = (value: unknown) => (typeof value === 'string' && isUuid(value) ? value : null);

export function notificationTarget(n: AppNotification): string | null {
  const m = n.metadata;
  switch (n.type) {
    case 'alert': {
      const mention = idOf(m.mentionId);
      return mention ? `/mentions/${mention}` : '/alerts';
    }
    case 'report.ready': {
      const report = idOf(m.reportId);
      return report ? `/reports/${report}` : '/reports';
    }
    case 'quota_80':
    case 'quota_100':
    case 'billing.addon_activated':
      return '/billing/addons';
    case 'billing.payment_succeeded':
    case 'billing.renewed':
      return '/billing';
    case 'platform.announcement':
      return null;
  }
  if (n.type.startsWith('billing.')) {
    const target = internalPath(m.url);
    if (target) return target;
    const invoice = idOf(m.invoiceId);
    if (invoice) return `/billing/invoices/${invoice}`;
    if (n.type === 'billing.referral_reward' || n.type === 'billing.reward_applied') return '/billing/referrals';
    if (n.type.startsWith('billing.addon')) return '/billing/addons';
    return '/billing';
  }
  return internalPath(m.url);
}

export function notificationIcon(type: string): LucideIcon {
  if (type === 'alert') return BellRing;
  if (type === 'report.ready') return FileText;
  if (type.startsWith('quota_')) return Gauge;
  if (type.startsWith('billing.addon')) return Package;
  if (type.startsWith('billing.')) return CreditCard;
  if (type === 'platform.announcement') return Megaphone;
  return Info;
}

const relative = new Intl.RelativeTimeFormat('en-NG', { numeric: 'auto' });
export function timeAgo(value: string, now = Date.now()): string {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return 'Just now';
  if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), 'hour');
  return relative.format(Math.round(seconds / 86400), 'day');
}
