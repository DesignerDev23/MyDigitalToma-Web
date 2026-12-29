import { z } from 'zod';
import type { Method } from '../client';
import type { Body, BodyName } from './bodies';
import * as s from './schemas';

export type Permission =
  | 'platform.orgs.read'
  | 'platform.audit.read'
  | 'platform.support.grant'
  | 'platform.ai.read'
  | 'platform.billing.read'
  | 'platform.orgs.suspend'
  | 'platform.staff.manage'
  | 'platform.plans.manage'
  | 'platform.control';

export interface ListQuery {
  limit?: number;
  offset?: number;
  organizationId?: string;
  status?: string;
  q?: string;
}
export interface AuditQuery extends Pick<ListQuery, 'limit' | 'offset' | 'organizationId'> {
  action?: string;
  actorId?: string;
  from?: string;
  to?: string;
}
export interface DaysQuery {
  days?: number;
}
type Filter = 'organizationId' | 'status' | 'q';
type Page<F extends Filter> = Pick<ListQuery, 'limit' | 'offset' | F>;

export interface PlatformSpec<R extends z.ZodType = z.ZodType, B extends BodyName | never = never, Q = never> {
  method: Method;
  path: string;
  schema: R;
  body?: B;
  /** null means any signed-in staff member. */
  permission: Permission | null;
  timeoutMs: number;
  query: readonly string[];
  readonly __query?: Q;
}

const LONG = 120_000;
const MEDIUM = 60_000;
const READ: Permission = 'platform.orgs.read';
const AUDIT: Permission = 'platform.audit.read';
const SUPPORT: Permission = 'platform.support.grant';
const AI: Permission = 'platform.ai.read';
const BILLING: Permission = 'platform.billing.read';
const STAFF: Permission = 'platform.staff.manage';
const PLANS: Permission = 'platform.plans.manage';
const SUSPEND: Permission = 'platform.orgs.suspend';
const CONTROL: Permission = 'platform.control';

const arr = <T extends z.ZodType>(schema: T) => z.array(schema);
const ack = s.ack;

function split(route: string) {
  const [method, path] = route.split(' ') as [Method, string];
  return { method, path: `/platform/${path}` };
}
function get<R extends z.ZodType>(path: string, schema: R, permission: Permission | null = CONTROL): PlatformSpec<R> {
  return { ...split(`GET ${path}`), schema, permission, timeoutMs: 20_000, query: [] };
}
function page<F extends Filter = never>() {
  return <R extends z.ZodType>(path: string, schema: R, permission: Permission, ...filters: F[]): PlatformSpec<R, never, Page<F>> => ({ ...get(path, schema, permission), query: ['limit', 'offset', ...filters] });
}
function days<R extends z.ZodType>(path: string, schema: R, permission: Permission): PlatformSpec<R, never, DaysQuery> {
  return { ...get(path, schema, permission), query: ['days'] };
}
function act<R extends z.ZodType>(route: `${Method} ${string}`, schema: R, permission: Permission = CONTROL, timeoutMs = 20_000): PlatformSpec<R> {
  return { ...split(route), schema, permission, timeoutMs, query: [] };
}
function send<R extends z.ZodType, B extends BodyName>(route: `${Method} ${string}`, body: B, schema: R, permission: Permission | null = CONTROL, timeoutMs = 20_000): PlatformSpec<R, B> {
  return { ...split(route), schema, body, permission, timeoutMs, query: [] };
}

export const platformEndpoints = {
  authMe: get('auth/me', s.authMe, null),
  me: get('me', s.staffRow, null),
  changePassword: send('POST me/password', 'ownPassword', s.message, null),

  metrics: get('metrics', s.metrics, READ),
  trends: days('metrics/trends', arr(s.trend), READ),

  searchOrganizations: page<'q' | 'status'>()('search/organizations', arr(s.orgSearch), READ, 'q', 'status'),
  organizations: get('organizations', arr(s.orgRow), READ),
  organization: get('organizations/:id', s.orgDetail, READ),
  suspendOrganization: send('POST organizations/:id/suspend', 'suspend', s.orgStatus, SUSPEND),
  restoreOrganization: act('POST organizations/:id/restore', s.orgStatus, SUSPEND),
  updateOrganization: send('PATCH organizations/:id', 'orgUpdate', s.orgUpdated),
  deleteOrganization: send('DELETE organizations/:id', 'confirmDelete', ack, CONTROL, MEDIUM),
  addMember: send('POST organizations/:id/members', 'memberAdd', ack),
  updateMember: send('PATCH organizations/:id/members/:sub', 'memberUpdate', ack),
  removeMember: act('DELETE organizations/:id/members/:sub', ack),
  transferOwnership: send('POST organizations/:id/transfer-ownership', 'transferOwner', ack),
  invitations: page<'organizationId'>()('invitations', arr(s.invitation), CONTROL, 'organizationId'),
  revokeInvitation: act('DELETE invitations/:id', ack),
  updateSubscription: send('PATCH organizations/:id/subscription', 'subscription', ack, CONTROL, MEDIUM),
  extendTrial: send('POST organizations/:id/subscription/extend-trial', 'extendTrial', ack),
  createInvoice: send('POST organizations/:id/invoices', 'manualInvoice', ack),
  grantAddon: send('POST organizations/:id/addons', 'grantAddon', s.addonGranted),
  grantReward: send('POST organizations/:id/rewards', 'grantReward', ack),
  quotaOverrides: get('organizations/:id/quota-overrides', arr(s.quotaOverride), BILLING),
  setQuota: send('POST organizations/:id/quota-overrides', 'quota', s.quotaSet, PLANS),
  deleteQuota: act('DELETE organizations/:id/quota-overrides/:metric', ack),
  setUsage: send('PUT organizations/:id/usage', 'usage', ack),
  setOrgXCap: send('PUT organizations/:id/spend-limits/x', 'xCap', ack),
  clearOrgXCap: act('DELETE organizations/:id/spend-limits/x', ack),
  monitoring: get('organizations/:id/monitoring', s.monitoring),
  setSource: send('PATCH organizations/:id/sources/:code', 'enabled', ack),
  setAlert: send('PATCH organizations/:id/alerts/:sub', 'enabled', ack),
  runCollection: act('POST organizations/:id/collection/run', s.started),
  requeueAnalysis: send('POST organizations/:id/analysis/requeue', 'requeue', s.requeued),
  deleteMention: send('DELETE organizations/:id/mentions/:sub', 'reason', ack),

  searchUsers: page<'q' | 'status'>()('search/users', arr(s.userSearch), READ, 'q', 'status'),
  users: get('users', arr(s.userRow), READ),
  user: get('users/:id', s.userDetail),
  setUserStatus: send('PATCH users/:id', 'userStatus', ack, SUSPEND),
  updateUser: send('PUT users/:id/profile', 'userProfile', ack),
  verifyUserEmail: act('POST users/:id/verify-email', ack),
  unlockUser: act('POST users/:id/unlock', ack),
  revokeUserSessions: act('POST users/:id/revoke-sessions', ack),
  resetUser2fa: act('POST users/:id/reset-2fa', ack),
  sendUserPasswordReset: act('POST users/:id/send-password-reset', ack),
  deleteUser: send('DELETE users/:id', 'confirmDelete', ack),

  grants: get('support-access', arr(s.grant), SUPPORT),
  createGrant: send('POST support-access', 'grant', s.grant, SUPPORT),
  revokeGrant: act('DELETE support-access/:id', ack, SUPPORT),
  snapshot: get('support/organizations/:id', s.snapshot, SUPPORT),

  billingOverview: days('billing/overview', s.billingOverview, BILLING),
  commerceOverview: days('commerce/overview', s.commerceOverview, BILLING),
  syncPlans: act('POST billing/paystack/sync-plans', arr(s.syncedPlan), CONTROL, LONG),
  reconcile: act('POST billing/reconcile', s.reconciled, CONTROL, LONG),
  runCommerce: act('POST commerce/run', s.lifecycle, CONTROL, LONG),
  subscriptions: get('subscriptions', arr(s.subscription), BILLING),
  usage: get('usage', s.usage, BILLING),
  invoices: page<'organizationId' | 'status'>()('invoices', arr(s.invoice), BILLING, 'organizationId', 'status'),
  updateInvoice: send('PATCH invoices/:id', 'invoice', ack),
  webhooks: page<'q'>()('billing/webhooks', arr(s.webhook), BILLING, 'q'),
  plans: get('plans', arr(s.plan), BILLING),
  updatePlan: send('PATCH plans/:id', 'plan', ack, PLANS),
  packs: get('addon-packs', arr(s.pack), BILLING),
  createPack: send('POST addon-packs', 'packCreate', ack),
  updatePack: send('PATCH addon-packs/:id', 'packUpdate', ack),
  addons: page<'organizationId' | 'status'>()('addons', arr(s.addon), BILLING, 'organizationId', 'status'),
  revokeAddon: act('POST addons/:id/revoke', ack),
  coupons: page<'q'>()('coupons', arr(s.coupon), BILLING, 'q'),
  createCoupon: send('POST coupons', 'couponCreate', ack),
  updateCoupon: send('PATCH coupons/:id', 'couponUpdate', ack),
  disableCoupon: act('DELETE coupons/:id', ack),
  redemptions: get('coupons/:id/redemptions', arr(s.redemption), BILLING),
  referrals: page<'organizationId' | 'status'>()('referrals', arr(s.referral), BILLING, 'organizationId', 'status'),
  rejectReferral: act('POST referrals/:id/reject', ack),
  rewards: page<'organizationId' | 'status'>()('rewards', arr(s.reward), BILLING, 'organizationId', 'status'),
  voidReward: act('POST rewards/:id/void', ack),
  commerceSettings: get('commerce/settings', s.commerceSettings, BILLING),
  updateCommerceSettings: send('PATCH commerce/settings', 'commerceSettings', ack),

  connectors: get('connectors', arr(s.connector), READ),
  connectorHealth: get('connectors/health', arr(s.connectorHealth), READ),
  setConnector: send('PATCH connectors/:code', 'enabled', ack),
  checkConnector: send('POST connectors/:code/check', 'connectorCheck', s.connectorCheck, CONTROL, LONG),
  clearCache: send('POST cache/clear', 'cacheClear', s.cacheCleared),
  feeds: get('rss-feeds', arr(s.feed), READ),
  createFeed: send('POST rss-feeds', 'feedCreate', ack),
  updateFeed: send('PATCH rss-feeds/:id', 'feedUpdate', ack),
  deleteFeed: act('DELETE rss-feeds/:id', ack),
  runs: page<'organizationId' | 'status'>()('collection/runs', arr(s.run), READ, 'organizationId', 'status'),
  run: get('collection/runs/:id', s.runDetail, READ),
  retryRun: act('POST collection/runs/:id/retry', s.started),
  smartSearches: page<'organizationId' | 'status'>()('smart-searches', arr(s.smartSearch), CONTROL, 'organizationId', 'status'),
  competitors: page<'organizationId'>()('competitors', arr(s.competitor), BILLING, 'organizationId'),
  disableCompetitor: act('POST competitors/:id/disable', ack),
  costs: days('costs', s.costs, BILLING),
  spendLimits: get('spend-limits', s.spendLimits, BILLING),
  setXCap: send('PUT spend-limits/x', 'xCap', ack),

  analysis: get('analysis', s.analysis, AI),
  accuracySummary: get('ai-accuracy/summary', s.accuracySummary, AI),
  samples: { ...get('ai-accuracy/samples', arr(s.sample), AI), query: ['language'] } as PlatformSpec<z.ZodArray<typeof s.sample>, never, { language?: s.AccuracyLanguage }>,
  createSample: send('POST ai-accuracy/samples', 'sampleCreate', ack),
  updateSample: send('PATCH ai-accuracy/samples/:id', 'sampleUpdate', ack),
  deleteSample: act('DELETE ai-accuracy/samples/:id', ack),
  accuracyRuns: get('ai-accuracy/runs', arr(s.accuracyRun), AI),
  startAccuracyRun: send('POST ai-accuracy/runs', 'accuracyRun', ack),
  accuracyRun: get('ai-accuracy/runs/:id', s.accuracyRunDetail, AI),

  announce: send('POST announcements', 'announcement', s.announced, CONTROL, MEDIUM),
  mail: page<'organizationId' | 'status' | 'q'>()('mail', arr(s.mail), CONTROL, 'organizationId', 'status', 'q'),
  retryMail: act('POST mail/:id/retry', s.mailRetried, CONTROL, MEDIUM),
  reports: page<'organizationId' | 'status'>()('reports', arr(s.report), CONTROL, 'organizationId', 'status'),
  createReport: send('POST reports', 'report', s.reportResult, CONTROL, LONG),
  scheduleReports: send('POST reports/schedule', 'schedule', s.scheduled, CONTROL, MEDIUM),
  regenerateReport: act('POST reports/:id/regenerate', s.reportResult, CONTROL, LONG),
  exports: page<'organizationId' | 'status'>()('exports', arr(s.exportJob), CONTROL, 'organizationId', 'status'),
  retryExport: act('POST exports/:id/retry', ack),

  system: get('system', s.system),
  failedJobs: get('jobs/failed', s.failedJobs, READ),
  retryQueue: act('POST jobs/:queue/retry', s.queueAction),
  cleanQueue: act('POST jobs/:queue/clean', s.queueAction),
  settings: get('settings', s.settings, READ),
  updateSettings: send('PATCH settings', 'settings', ack),
  searchAudit: { ...get('search/audit', arr(s.audit), AUDIT), query: ['limit', 'offset', 'organizationId', 'action', 'actorId', 'from', 'to'] } as PlatformSpec<z.ZodArray<typeof s.audit>, never, AuditQuery>,
  audit: get('audit', arr(s.audit), AUDIT),
  loginAttempts: page<'q' | 'status'>()('login-attempts', arr(s.loginAttempt), CONTROL, 'q', 'status'),
  staff: get('staff', arr(s.staffRow), STAFF),
  createStaff: send('POST staff', 'staffCreate', ack, STAFF),
  updateStaff: send('PATCH staff/:id', 'staffUpdate', ack, STAFF),
  updateStaffProfile: send('PUT staff/:id/profile', 'staffProfile', ack),
  unlockStaff: act('POST staff/:id/unlock', ack),
  revokeStaffSessions: act('POST staff/:id/revoke-sessions', ack),
  resetStaff2fa: act('POST staff/:id/reset-2fa', ack),
  deleteStaff: act('DELETE staff/:id', ack),
};

export type PlatformEndpoint = keyof typeof platformEndpoints;
type SpecOf<K extends PlatformEndpoint> = (typeof platformEndpoints)[K];
export type PlatformResponse<K extends PlatformEndpoint> = z.output<SpecOf<K>['schema']>;
export type PlatformBodyName<K extends PlatformEndpoint> = SpecOf<K> extends PlatformSpec<z.ZodType, infer B, unknown> ? B : never;
export type PlatformQuery<K extends PlatformEndpoint> = SpecOf<K> extends PlatformSpec<z.ZodType, BodyName, infer Q> ? Q : never;
export type PlatformBody<K extends PlatformEndpoint> = [PlatformBodyName<K>] extends [never] ? never : Body<PlatformBodyName<K>>;

export interface PlatformArgs<K extends PlatformEndpoint> {
  id?: string;
  sub?: string;
  body?: PlatformBody<K>;
  query?: PlatformQuery<K>;
  signal?: AbortSignal;
}
