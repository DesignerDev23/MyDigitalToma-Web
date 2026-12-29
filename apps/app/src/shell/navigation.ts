import {
  Activity,
  Bell,
  BookOpenText,
  Building2,
  CreditCard,
  Download,
  FileText,
  FilePen,
  Hash,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  MessageSquareText,
  MonitorSmartphone,
  Package,
  Radar,
  Radio,
  Receipt,
  Scale,
  ScrollText,
  ShieldCheck,
  UserRound,
  Users,
  Gift,
  type LucideIcon,
} from 'lucide-react';
import type { Permission } from '../permissions/permissions';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
  keywords?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    label: 'Monitor',
    items: [
      { path: '/', label: 'Dashboard', icon: LayoutGrid, permission: 'dashboard.read', keywords: 'overview home' },
      { path: '/mentions', label: 'Mentions', icon: MessageSquareText, permission: 'mentions.read' },
      { path: '/insights', label: 'Insights', icon: Lightbulb, permission: 'insights.read', keywords: 'trends sentiment' },
      { path: '/competitors', label: 'Competitors', icon: Scale, permission: 'keywords.read', keywords: 'share of voice' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { path: '/briefings', label: 'Briefings', icon: BookOpenText, permission: 'briefings.read', keywords: 'ai summary' },
      { path: '/smart-search', label: 'Smart search', icon: Radar, permission: 'smart_search.read', keywords: 'tiktok facebook instagram social' },
      { path: '/alerts', label: 'Alerts', icon: Bell, permission: 'alerts.read' },
    ],
  },
  {
    label: 'Output',
    items: [
      { path: '/reports', label: 'Reports', icon: FileText, permission: 'reports.read', keywords: 'pdf monthly' },
      { path: '/exports', label: 'Exports', icon: Download, permission: 'exports.read', keywords: 'csv xlsx excel' },
    ],
  },
  {
    label: 'Setup',
    items: [
      { path: '/settings/keywords', label: 'Keywords', icon: Hash, permission: 'keywords.read', keywords: 'search words track exclude' },
      { path: '/settings/sources', label: 'Sources', icon: Radio, permission: 'sources.read', keywords: 'rss facebook news' },
      { path: '/collection', label: 'Collection runs', icon: Activity, permission: 'collection.read', keywords: 'search history' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { path: '/settings/team', label: 'Team', icon: Users, permission: 'members.read', keywords: 'members invite roles' },
      { path: '/settings/workspace', label: 'Workspace settings', icon: Building2, permission: 'org.read', keywords: 'brand timezone' },
      { path: '/settings/audit', label: 'Audit log', icon: ScrollText, permission: 'audit.read', keywords: 'activity history' },
      { path: '/billing', label: 'Billing', icon: CreditCard, permission: 'billing.read', keywords: 'plan subscription payment' },
    ],
  },
];

export const accountItems: NavItem[] = [
  { path: '/account', label: 'Profile', icon: UserRound },
  { path: '/account/security', label: 'Security', icon: KeyRound, keywords: 'password two-factor' },
  { path: '/account/sessions', label: 'Sessions', icon: MonitorSmartphone, keywords: 'devices' },
  { path: '/account/privacy', label: 'Privacy', icon: ShieldCheck, keywords: 'data delete account' },
];

export const billingItems: NavItem[] = [
  { path: '/billing/addons', label: 'Add-ons', icon: Package, permission: 'billing.read' },
  { path: '/billing/invoices', label: 'Invoices', icon: Receipt, permission: 'billing.read', keywords: 'receipts' },
  { path: '/billing/referrals', label: 'Referrals', icon: Gift, permission: 'billing.read' },
  { path: '/billing/details', label: 'Billing details', icon: FilePen, permission: 'billing.read' },
];

export interface Crumb {
  label: string;
  path?: string;
}

const detailLabels: Record<string, string> = {
  '/mentions': 'Mention',
  '/competitors': 'Competitor',
  '/briefings': 'Briefing',
  '/smart-search': 'Search',
  '/reports': 'Report',
  '/exports': 'Export',
  '/collection': 'Run',
  '/billing/invoices': 'Invoice',
};

const extraLabels: Record<string, string> = {
  '/billing/success': 'Payment status',
  '/billing/cancel': 'Payment cancelled',
  '/billing/stub/checkout': 'Simulated checkout',
  '/notifications': 'Notifications',
};

export function breadcrumbsFor(pathname: string): Crumb[] {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return [{ label: 'Dashboard' }];
  if (path === '/notifications') return [{ label: 'Notifications' }];
  const account = accountItems.find((i) => i.path === path);
  if (account) return path === '/account' ? [{ label: 'Account' }] : [{ label: 'Account', path: '/account' }, { label: account.label }];
  if (path.startsWith('/billing')) {
    const root: Crumb = { label: 'Billing', path: '/billing' };
    if (path === '/billing') return [{ label: 'Billing' }];
    const child = billingItems.find((i) => path === i.path || path.startsWith(`${i.path}/`));
    if (child && child.path !== path) return [root, { label: child.label, path: child.path }, { label: detailLabels[child.path] ?? 'Details' }];
    return [root, { label: child?.label ?? extraLabels[path] ?? 'Details' }];
  }
  for (const group of navGroups) {
    for (const item of group.items) {
      if (item.path === '/') continue;
      if (path === item.path) return [{ label: group.label }, { label: item.label }];
      if (path.startsWith(`${item.path}/`)) return [{ label: group.label }, { label: item.label, path: item.path }, { label: detailLabels[item.path] ?? 'Details' }];
    }
  }
  return [{ label: 'Not found' }];
}
