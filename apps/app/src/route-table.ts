import type { Permission } from './permissions/permissions';

export interface AppRoute {
  path: string;
  title: string;
  permission?: Permission;
  pattern: RegExp;
}

const table: Array<[string, string, Permission?]> = [
  ['/', 'Dashboard', 'dashboard.read'],
  ['/mentions', 'Mentions', 'mentions.read'],
  ['/mentions/:id', 'Mention', 'mentions.read'],
  ['/insights', 'Insights', 'insights.read'],
  ['/competitors', 'Competitors', 'keywords.read'],
  ['/competitors/:id', 'Competitor', 'keywords.read'],
  ['/briefings', 'Briefings', 'briefings.read'],
  ['/briefings/:id', 'Briefing', 'briefings.read'],
  ['/smart-search', 'Smart search', 'smart_search.read'],
  ['/smart-search/:id', 'Smart search run', 'smart_search.read'],
  ['/alerts', 'Alerts', 'alerts.read'],
  ['/reports', 'Reports', 'reports.read'],
  ['/reports/:id', 'Report', 'reports.read'],
  ['/exports', 'Exports', 'exports.read'],
  ['/exports/:id', 'Export', 'exports.read'],
  ['/settings/keywords', 'Keywords', 'keywords.read'],
  ['/settings/sources', 'Sources', 'sources.read'],
  ['/collection', 'Collection runs', 'collection.read'],
  ['/collection/:id', 'Collection run', 'collection.read'],
  ['/settings/team', 'Team', 'members.read'],
  ['/settings/workspace', 'Workspace settings', 'org.read'],
  ['/settings/audit', 'Audit log', 'audit.read'],
  ['/billing', 'Billing', 'billing.read'],
  ['/billing/addons', 'Add-ons', 'billing.read'],
  ['/billing/invoices', 'Invoices', 'billing.read'],
  ['/billing/invoices/:id', 'Invoice', 'billing.read'],
  ['/billing/referrals', 'Referrals', 'billing.read'],
  ['/billing/details', 'Billing details', 'billing.read'],
  ['/billing/success', 'Payment status', 'billing.read'],
  ['/billing/cancel', 'Payment cancelled', 'billing.read'],
  ['/billing/stub/checkout', 'Simulated checkout', 'billing.read'],
  ['/account', 'Profile'],
  ['/account/security', 'Security'],
  ['/account/sessions', 'Sessions'],
  ['/account/privacy', 'Privacy'],
  ['/notifications', 'Notifications', 'org.read'],
];

export const routes: AppRoute[] = table.map(([path, title, permission]) => ({
  path,
  title,
  permission,
  pattern: new RegExp(`^${path.replace(':id', '[0-9a-f-]{36}')}$`, 'i'),
}));
