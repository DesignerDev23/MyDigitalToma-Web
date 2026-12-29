import type { PlatformEndpoint } from '@mdt/api/platform';
import type { NavLinkItem } from '@mdt/ui/app';
import {
  Activity, BadgePercent, Brain, Building2, Cable, Coins, CreditCard, Download, FileText, Gauge, Gift, History, KeyRound, LayoutDashboard, LifeBuoy, Mail, MailPlus, Megaphone,
  Package, Radar, Receipt, Rss, ScanSearch, Settings, Sparkles, Swords, Target, UserCog, UserRound, Users, Wallet, Webhook,
} from 'lucide-react';

export interface NavItem extends NavLinkItem {
  /** The endpoint this page needs. */
  call: PlatformEndpoint;
  keywords?: string;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  { label: 'Overview', items: [{ path: '/', label: 'Dashboard', icon: LayoutDashboard, call: 'metrics' }] },
  {
    label: 'Customers',
    items: [
      { path: '/workspaces', label: 'Workspaces', icon: Building2, call: 'searchOrganizations', keywords: 'organizations' },
      { path: '/users', label: 'Users', icon: Users, call: 'searchUsers' },
      { path: '/invitations', label: 'Invitations', icon: MailPlus, call: 'invitations' },
      { path: '/support-access', label: 'Support access', icon: LifeBuoy, call: 'grants' },
    ],
  },
  {
    label: 'Billing',
    items: [
      { path: '/billing', label: 'Billing overview', icon: Wallet, call: 'billingOverview', keywords: 'revenue mrr' },
      { path: '/billing/subscriptions', label: 'Subscriptions', icon: CreditCard, call: 'subscriptions' },
      { path: '/billing/invoices', label: 'Invoices', icon: Receipt, call: 'invoices' },
      { path: '/billing/plans', label: 'Plans', icon: Sparkles, call: 'plans' },
      { path: '/billing/addons', label: 'Add-ons', icon: Package, call: 'packs' },
      { path: '/billing/coupons', label: 'Coupons', icon: BadgePercent, call: 'coupons' },
      { path: '/billing/referrals', label: 'Referrals', icon: Gift, call: 'referrals', keywords: 'rewards' },
      { path: '/billing/webhooks', label: 'Webhooks', icon: Webhook, call: 'webhooks' },
      { path: '/billing/settings', label: 'Commerce settings', icon: Settings, call: 'commerceSettings', keywords: 'vat trial' },
    ],
  },
  {
    label: 'Monitoring',
    items: [
      { path: '/monitoring/connectors', label: 'Connectors', icon: Cable, call: 'connectors', keywords: 'sources' },
      { path: '/monitoring/runs', label: 'Collection runs', icon: Radar, call: 'runs' },
      { path: '/monitoring/feeds', label: 'RSS feeds', icon: Rss, call: 'feeds' },
      { path: '/monitoring/smart-searches', label: 'Smart searches', icon: ScanSearch, call: 'smartSearches' },
      { path: '/monitoring/competitors', label: 'Competitors', icon: Swords, call: 'competitors' },
      { path: '/monitoring/costs', label: 'Costs and limits', icon: Coins, call: 'costs' },
    ],
  },
  {
    label: 'AI',
    items: [
      { path: '/ai', label: 'Analysis', icon: Brain, call: 'analysis' },
      { path: '/ai/accuracy', label: 'Accuracy', icon: Target, call: 'accuracySummary' },
    ],
  },
  {
    label: 'Communications',
    items: [
      { path: '/communications/announcements', label: 'Announcements', icon: Megaphone, call: 'announce' },
      { path: '/communications/mail', label: 'Email', icon: Mail, call: 'mail' },
      { path: '/communications/reports', label: 'Reports', icon: FileText, call: 'reports' },
      { path: '/communications/exports', label: 'Exports', icon: Download, call: 'exports' },
    ],
  },
  {
    label: 'System',
    items: [
      { path: '/system', label: 'Health', icon: Activity, call: 'system', keywords: 'jobs queues' },
      { path: '/system/settings', label: 'Platform settings', icon: Gauge, call: 'settings' },
      { path: '/system/audit', label: 'Audit log', icon: History, call: 'searchAudit' },
      { path: '/system/logins', label: 'Login attempts', icon: KeyRound, call: 'loginAttempts' },
      { path: '/system/staff', label: 'Staff', icon: UserCog, call: 'staff' },
    ],
  },
];

export const accountItem: NavItem = { path: '/account', label: 'Account', icon: UserRound, call: 'me' };

const items = [...navGroups.flatMap((g) => g.items), accountItem];

/** The most specific navigation item for a path. */
export function activeItem(pathname: string) {
  return items.filter((i) => (i.path === '/' ? pathname === '/' : pathname === i.path || pathname.startsWith(`${i.path}/`))).sort((a, b) => b.path.length - a.path.length)[0];
}
export const isActivePath = (pathname: string, path: string) => activeItem(pathname)?.path === path;

export function breadcrumbsFor(pathname: string): Array<{ label: string; path?: string }> {
  const item = activeItem(pathname);
  if (!item) return [{ label: 'Admin', path: '/' }, { label: 'Not found' }];
  const group = navGroups.find((g) => g.items.includes(item));
  const crumbs: Array<{ label: string; path?: string }> = group && group.label !== 'Overview' ? [{ label: group.label }] : [];
  if (pathname !== item.path) return [...crumbs, { label: item.label, path: item.path }, { label: 'Details' }];
  return [...crumbs, { label: item.label }];
}
