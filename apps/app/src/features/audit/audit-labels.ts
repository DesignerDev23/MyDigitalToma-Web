import { isUuid, type AuditEntry, type Membership } from '@mdt/api';
import type { StatusTone } from '@mdt/ui';
import { Activity, Bell, BookOpenText, Building2, CreditCard, Download, FileText, Hash, KeyRound, MessageSquareText, Radio, Scale, ScrollText, Users, type LucideIcon } from 'lucide-react';
import { humanise } from '../../lib/labels';

interface Category {
  label: string;
  noun: string;
  icon: LucideIcon;
  path?: string;
  detail?: boolean;
}

const categories: Record<string, Category> = {
  organization: { label: 'Workspace', noun: 'workspace settings', icon: Building2, path: '/settings/workspace' },
  onboarding: { label: 'Workspace', noun: 'setup', icon: Building2 },
  membership: { label: 'Team', noun: 'member', icon: Users, path: '/settings/team' },
  member: { label: 'Team', noun: 'member', icon: Users, path: '/settings/team' },
  invitation: { label: 'Team', noun: 'invitation', icon: Users, path: '/settings/team' },
  billing: { label: 'Billing', noun: 'billing', icon: CreditCard, path: '/billing' },
  subscription: { label: 'Billing', noun: 'subscription', icon: CreditCard, path: '/billing' },
  invoice: { label: 'Billing', noun: 'invoice', icon: CreditCard, path: '/billing/invoices', detail: true },
  addon: { label: 'Billing', noun: 'add-on', icon: CreditCard, path: '/billing/addons' },
  keyword: { label: 'Keywords', noun: 'keyword', icon: Hash, path: '/settings/keywords' },
  source: { label: 'Sources', noun: 'source', icon: Radio, path: '/settings/sources' },
  rss_feed: { label: 'Sources', noun: 'RSS feed', icon: Radio, path: '/settings/sources' },
  rss: { label: 'Sources', noun: 'RSS feed', icon: Radio, path: '/settings/sources' },
  facebook_page: { label: 'Sources', noun: 'Facebook page', icon: Radio, path: '/settings/sources' },
  collection: { label: 'Collection', noun: 'collection run', icon: Activity, path: '/collection', detail: true },
  mention: { label: 'Mentions', noun: 'mention', icon: MessageSquareText, path: '/mentions', detail: true },
  analysis: { label: 'Mentions', noun: 'analysis', icon: MessageSquareText, path: '/' },
  competitor: { label: 'Competitors', noun: 'competitor', icon: Scale, path: '/competitors', detail: true },
  briefing: { label: 'Briefings', noun: 'briefing', icon: BookOpenText, path: '/briefings', detail: true },
  smart_search: { label: 'Smart search', noun: 'smart search', icon: Activity, path: '/smart-search', detail: true },
  alert: { label: 'Alerts', noun: 'alert', icon: Bell, path: '/alerts' },
  report: { label: 'Reports', noun: 'report', icon: FileText, path: '/reports', detail: true },
  export: { label: 'Exports', noun: 'export', icon: Download, path: '/exports', detail: true },
  auth: { label: 'Sign-in', noun: 'session', icon: KeyRound },
};

const known: Record<string, string> = {
  'organization.update': 'Updated workspace settings',
  'organization.create': 'Created the workspace',
  'onboarding.complete': 'Finished setup',
  'membership.update': 'Changed a member’s role',
  'membership.role_update': 'Changed a member’s role',
  'membership.remove': 'Removed a member',
  'membership.delete': 'Removed a member',
  'invitation.create': 'Sent an invitation',
  'invitation.accept': 'Accepted an invitation',
  'invitation.revoke': 'Revoked an invitation',
  'billing.checkout': 'Started a checkout',
  'billing.change_plan': 'Changed the plan',
  'billing.cancel': 'Cancelled the subscription',
  'billing.verify': 'Verified a payment',
  'billing.addon_purchase': 'Bought an add-on',
  'billing.addon_cancel': 'Cancelled an add-on',
  'billing.addon_grant': 'Granted an add-on',
  'auth.login': 'Signed in',
  'auth.logout': 'Signed out',
  'report.create': 'Created a report',
  'export.create': 'Created an export',
  'briefing.create': 'Created a briefing',
  'billing.profile_update': 'Updated billing details',
  'billing.referral_apply': 'Applied a referral code',
  'billing.invoice_email': 'Emailed an invoice',
  'mention.bookmark': 'Bookmarked a mention',
  'mention.unbookmark': 'Removed a bookmark',
  'mention.tags': 'Updated mention tags',
  'mention.correct': 'Corrected a mention',
  'mention.correction': 'Corrected a mention',
  'collection.run': 'Started a collection run',
  'collection.start': 'Started a collection run',
  'competitor.collect': 'Searched for competitor mentions',
  'report.settings_update': 'Changed automatic reports',
  'alert.evaluate': 'Ran alert checks',
  'analysis.run': 'Ran analysis',
  'smart_search.run': 'Ran a smart search',
  'source.health_check': 'Checked a source',
};

const verbs: Record<string, { past: string; tone: StatusTone }> = {
  create: { past: 'Added', tone: 'positive' },
  created: { past: 'Added', tone: 'positive' },
  add: { past: 'Added', tone: 'positive' },
  update: { past: 'Updated', tone: 'info' },
  updated: { past: 'Updated', tone: 'info' },
  delete: { past: 'Deleted', tone: 'negative' },
  deleted: { past: 'Deleted', tone: 'negative' },
  remove: { past: 'Removed', tone: 'negative' },
  removed: { past: 'Removed', tone: 'negative' },
  revoke: { past: 'Revoked', tone: 'negative' },
  revoked: { past: 'Revoked', tone: 'negative' },
  cancel: { past: 'Cancelled', tone: 'warning' },
  canceled: { past: 'Cancelled', tone: 'warning' },
  enable: { past: 'Turned on', tone: 'positive' },
  disable: { past: 'Turned off', tone: 'warning' },
  accept: { past: 'Accepted', tone: 'positive' },
  complete: { past: 'Completed', tone: 'positive' },
  run: { past: 'Ran', tone: 'info' },
  start: { past: 'Started', tone: 'info' },
  generate: { past: 'Generated', tone: 'info' },
  download: { past: 'Downloaded', tone: 'pending' },
};

const hidden = /\b(apify|newsapi|openai|anthropic|gemini|paystack|stub)\b/gi;
const clean = (text: string) => text.replace(hidden, '').replace(/\s+/g, ' ').trim();

function categoryOf(entry: AuditEntry): Category {
  const prefix = entry.action.split('.')[0] ?? '';
  const resource = entry.resource_type ?? '';
  const found = categories[prefix] ?? categories[prefix.replace(/s$/, '')] ?? categories[resource] ?? categories[resource.replace(/s$/, '')];
  if (found) return found;
  const label = humanise(clean(prefix || resource || 'other')) || 'Other';
  return { label, noun: label.toLowerCase(), icon: ScrollText };
}

export interface AuditView {
  entry: AuditEntry;
  title: string;
  category: string;
  icon: LucideIcon;
  tone: StatusTone;
  actorKey: string;
  actor: string;
  link?: string;
}

export function describeEntry(entry: AuditEntry, members: Map<string, Membership>, selfId: string | undefined): AuditView {
  const category = categoryOf(entry);
  const [, ...rest] = entry.action.split('.');
  const verbKey = rest.join('_').toLowerCase();
  const verb = verbs[verbKey];
  const article = /^[aeiou]/i.test(category.noun) ? 'an' : 'a';
  const title =
    known[entry.action] ??
    (verb ? `${verb.past} ${article} ${category.noun}` : verbKey ? `${category.label}: ${humanise(clean(verbKey)).toLowerCase() || 'activity'}` : humanise(clean(entry.action)) || 'Activity');

  let actorKey: string;
  let actor: string;
  if (entry.actor_type === 'platform') {
    actorKey = 'platform';
    actor = 'MyDigitalToma support';
  } else if (entry.actor_type === 'system' || !entry.actor_id) {
    actorKey = 'system';
    actor = 'System';
  } else {
    const member = members.get(entry.actor_id);
    actorKey = entry.actor_id;
    actor = member ? `${member.full_name.trim() || member.email}${member.user_id === selfId ? ' (you)' : ''}` : 'Former or unknown member';
  }

  const gone = verb?.tone === 'negative';
  const resource = entry.resource_type;
  const sameResource = !resource || (categories[resource] ?? categories[resource.replace(/s$/, '')]) === category;
  const link = category.detail && sameResource && !gone && isUuid(entry.resource_id) ? `${category.path}/${entry.resource_id}` : category.path;
  return { entry, title, category: category.label, icon: category.icon, tone: verb?.tone ?? (verbKey.includes('cancel') ? 'warning' : 'info'), actorKey, actor, link };
}
