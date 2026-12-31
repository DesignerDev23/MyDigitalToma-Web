import { z } from 'zod';
import type { Auth, Method } from './client';
import { plansSchema } from './plans';
import * as s from './schemas';

const LONG = 120_000;

interface Spec<B, Q, R extends z.ZodType> {
  method: Method;
  path: string;
  auth: Auth;
  schema: R;
  timeoutMs: number;
  readonly __types?: { body: B; query: Q };
}

/** Declares an endpoint. `B` is the JSON body and `Q` the query. */
function e<R extends z.ZodType, B = never, Q = never>(route: `${Method} ${string}`, schema: R, auth: Auth = 'tenant', timeoutMs = 20_000): Spec<B, Q, R> {
  const [method, path] = route.split(' ') as [Method, string];
  return { method, path, auth, schema, timeoutMs };
}

const arr = <T extends z.ZodType>(schema: T) => z.array(schema);
const msg = s.messageSchema;

type MemberRole = 'admin' | 'analyst' | 'viewer';
type Email = { email: string };
type Enabled = { enabled: boolean };
export interface CollectionSettingsInput {
  enabled?: boolean;
  scheduleMode?: 'plan' | 'interval' | 'daily';
  intervalMinutes?: number;
  dailyTime?: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  organizationName: string;
  referralCode?: string;
}
export interface LoginInput {
  email: string;
  password: string;
  totpCode?: string;
}
export interface OrganizationUpdate {
  name?: string;
  brandName?: string;
  website?: string;
  industry?: string;
  timezone?: string;
}
export interface KeywordInput {
  phrase: string;
  kind?: 'include' | 'exclude';
  exactPhrase?: boolean;
  language?: string;
  countryCode?: string;
}
export interface MentionsQuery {
  cursor?: string;
  limit?: number;
  from?: string;
  to?: string;
  sentiment?: s.Sentiment;
  topic?: string;
  source?: string;
  discoveryMethod?: s.DiscoveryMethod;
  q?: string;
  bookmarked?: boolean;
  analysisStatus?: s.AnalysisStatus;
  tag?: string;
}
export interface CorrectionInput {
  sentiment?: s.Sentiment;
  topic?: string;
  relevant?: boolean;
  summary?: string;
  language?: s.Language;
}
export interface CompetitorInput {
  name: string;
  phrases?: string[];
  website?: string | null;
}
export interface AlertInput {
  name: string;
  kind: 'watched_word' | 'negative_spike';
  phrase?: string;
  threshold?: number;
  emailEnabled?: boolean;
  inAppEnabled?: boolean;
}
export interface ExportInput {
  format?: 'csv' | 'xlsx';
  sentiment?: s.Sentiment;
  source?: string;
  q?: string;
}
export interface CheckoutInput {
  planCode: s.PlanCode;
  billingEmail?: string;
  couponCode?: string;
}
export type CouponInput = { code: string; planCode: s.PlanCode } | { code: string; addonCode: string; units: number };

/** Every JSON customer endpoint in the brief, except refresh and logout which the client owns. */
export const endpoints = {
  register: e<typeof s.registerResultSchema, RegisterInput>('POST /auth/register', s.registerResultSchema, 'public'),
  verifyEmail: e<typeof msg, { token: string }>('POST /auth/verify-email', msg, 'public'),
  resendVerification: e<typeof msg, Email>('POST /auth/resend-verification', msg, 'public'),
  login: e<typeof s.loginResultSchema, LoginInput>('POST /auth/login', s.loginResultSchema, 'public'),
  forgotPassword: e<typeof msg, Email>('POST /auth/forgot-password', msg, 'public'),
  resetPassword: e<typeof msg, { token: string; password: string }>('POST /auth/reset-password', msg, 'public'),
  changePassword: e<typeof msg, { currentPassword: string; newPassword: string }>('POST /auth/change-password', msg, 'user'),
  sessions: e('GET /auth/sessions', arr(s.sessionSchema), 'user'),
  revokeSession: e('DELETE /auth/sessions/:id', msg, 'user'),
  revokeAllSessions: e('DELETE /auth/sessions', msg, 'user'),
  totpSetup: e('POST /auth/totp/setup', s.totpSetupSchema, 'user'),
  totpConfirm: e<typeof msg, { code: string }>('POST /auth/totp/confirm', msg, 'user'),
  totpDisable: e<typeof msg, { password: string; code: string }>('POST /auth/totp/disable', msg, 'user'),
  me: e('GET /users/me', s.userSchema, 'user'),
  organizations: e('GET /users/me/organizations', arr(s.workspaceSummarySchema), 'user'),
  privacyExport: e('POST /privacy/export', s.privacyExportSchema, 'user', 60_000),
  deleteAccount: e<typeof msg, { password: string; confirm: 'DELETE' }>('POST /privacy/delete-account', msg, 'user', 60_000),

  createOrganization: e<typeof s.organizationCreatedSchema, { name: string }>('POST /organizations', s.organizationCreatedSchema, 'user'),
  organization: e('GET /organizations/current', s.organizationSchema),
  updateOrganization: e<typeof s.organizationSchema, OrganizationUpdate>('PATCH /organizations/current', s.organizationSchema),
  completeOnboarding: e('POST /onboarding/complete', msg),
  memberships: e('GET /memberships', arr(s.membershipSchema)),
  updateMembership: e<typeof msg, { role: MemberRole }>('PATCH /memberships/:id', msg),
  removeMembership: e('DELETE /memberships/:id', msg),
  invitations: e('GET /invitations', arr(s.invitationSchema)),
  invite: e<typeof msg, { email: string; role: MemberRole }>('POST /invitations', msg),
  revokeInvitation: e('DELETE /invitations/:id', msg),
  acceptInvitation: e<typeof s.invitationAcceptedSchema, { token: string; fullName: string; password: string }>('POST /invitations/accept', s.invitationAcceptedSchema, 'public'),
  audit: e('GET /audit', arr(s.auditEntrySchema)),
  notifications: e('GET /notifications', arr(s.notificationSchema)),
  readNotification: e('POST /notifications/:id/read', s.notificationSchema),

  keywords: e('GET /keywords', arr(s.keywordSchema)),
  createKeyword: e<typeof s.keywordSchema, KeywordInput>('POST /keywords', s.keywordSchema),
  updateKeyword: e<typeof s.keywordSchema, Partial<Omit<KeywordInput, 'kind'>>>('PATCH /keywords/:id', s.keywordSchema),
  deleteKeyword: e('DELETE /keywords/:id', msg),
  sources: e('GET /sources', arr(s.sourceSchema)),
  updateSource: e<typeof s.sourceSchema, Enabled>('PATCH /sources/:id', s.sourceSchema),
  checkSource: e('POST /sources/:id/health-check', s.sourceCheckSchema, 'tenant', 45_000),
  rssFeeds: e('GET /rss-feeds', arr(s.rssFeedSchema)),
  createRssFeed: e<typeof s.rssFeedSchema, { url: string; title?: string }>('POST /rss-feeds', s.rssFeedSchema),
  deleteRssFeed: e('DELETE /rss-feeds/:id', msg),
  facebookPages: e('GET /facebook-pages', arr(s.facebookPageSchema)),
  createFacebookPage: e<typeof s.facebookPageSchema, { pageUrl: string; pageName?: string }>('POST /facebook-pages', s.facebookPageSchema),
  updateFacebookPage: e<typeof s.facebookPageSchema, Enabled>('PATCH /facebook-pages/:id', s.facebookPageSchema),
  deleteFacebookPage: e('DELETE /facebook-pages/:id', msg),
  collectionSettings: e('GET /collection/settings', s.collectionSettingsSchema),
  updateCollectionSettings: e<typeof s.collectionSettingsSchema, CollectionSettingsInput>('PATCH /collection/settings', s.collectionSettingsSchema),
  startCollection: e('POST /collection/runs', s.collectionStartedSchema),
  collectionRuns: e('GET /collection/runs', arr(s.collectionRunSchema)),
  collectionRun: e('GET /collection/runs/:id', s.collectionRunDetailSchema),

  mentions: e<typeof s.mentionPageSchema, never, MentionsQuery>('GET /mentions', s.mentionPageSchema),
  mention: e('GET /mentions/:id', s.mentionDetailSchema),
  bookmark: e('POST /mentions/:id/bookmark', s.bookmarkResultSchema),
  unbookmark: e('DELETE /mentions/:id/bookmark', s.bookmarkResultSchema),
  setTags: e<typeof s.tagsResultSchema, { tags: string[] }>('PUT /mentions/:id/tags', s.tagsResultSchema),
  correctMention: e<typeof s.mentionSchema, CorrectionInput>('POST /mentions/:id/corrections', s.mentionSchema),
  analysisStatus: e('GET /analysis/status', s.analysisStateSchema),
  runAnalysis: e('POST /analysis/run', s.analysisRunSchema, 'tenant', LONG),

  dashboard: e('GET /dashboard', s.dashboardSchema),
  insights: e('GET /insights', s.insightsSchema),

  competitors: e('GET /competitors', s.competitorListSchema),
  createCompetitor: e<typeof s.competitorSchema, CompetitorInput>('POST /competitors', s.competitorSchema),
  updateCompetitor: e<typeof s.competitorSchema, Partial<CompetitorInput> & { enabled?: boolean }>('PATCH /competitors/:id', s.competitorSchema),
  deleteCompetitor: e('DELETE /competitors/:id', msg),
  collectCompetitor: e('POST /competitors/:id/collect', s.competitorCollectSchema),
  competitorMentions: e<z.ZodArray<typeof s.competitorMentionSchema>, never, { sentiment?: s.Sentiment; source?: string; limit?: number; offset?: number }>('GET /competitors/:id/mentions', arr(s.competitorMentionSchema)),
  comparison: e<typeof s.comparisonSchema, never, { days?: number; source?: string }>('GET /competitors/comparison', s.comparisonSchema),

  briefings: e('GET /briefings', arr(s.briefingSchema)),
  briefing: e('GET /briefings/:id', s.briefingSchema),
  createBriefing: e<typeof s.briefingSchema, { days: number }>('POST /briefings', s.briefingSchema, 'tenant', LONG),
  smartSearch: e<typeof s.smartSearchResultSchema, { query?: string; sites?: s.SmartSearchSite[] }>('POST /smart-search', s.smartSearchResultSchema, 'tenant', 180_000),
  smartSearchRuns: e('GET /smart-search/runs', arr(s.smartSearchRunSchema)),
  smartSearchRun: e('GET /smart-search/runs/:id', s.smartSearchRunSchema),
  alerts: e('GET /alerts', arr(s.alertSchema)),
  createAlert: e<typeof s.alertSchema, AlertInput>('POST /alerts', s.alertSchema),
  updateAlert: e<typeof s.alertSchema, Partial<Omit<AlertInput, 'kind'>> & { enabled?: boolean }>('PATCH /alerts/:id', s.alertSchema),
  deleteAlert: e('DELETE /alerts/:id', msg),
  alertEvents: e('GET /alerts/events', arr(s.alertEventSchema)),
  evaluateAlerts: e('POST /alerts/evaluate', s.alertEvaluationSchema, 'tenant', 45_000),

  reports: e('GET /reports', arr(s.reportSchema)),
  report: e('GET /reports/:id', s.reportSchema),
  createReport: e<typeof s.reportSchema, { month?: string }>('POST /reports', s.reportSchema, 'tenant', LONG),
  reportSettings: e('GET /reports/settings', s.reportSettingsSchema),
  updateReportSettings: e<typeof s.reportSettingsSchema, { autoMonthlyReports: boolean }>('PATCH /reports/settings', s.reportSettingsSchema),
  exports: e('GET /exports', arr(s.exportSchema)),
  exportJob: e('GET /exports/:id', s.exportSchema),
  createExport: e<typeof s.exportSchema, ExportInput>('POST /exports', s.exportSchema, 'tenant', LONG),

  plans: e('GET /plans', plansSchema, 'public'),
  subscription: e('GET /subscription', s.subscriptionSchema),
  usage: e('GET /usage', s.usageSchema),
  billingConfig: e('GET /billing/config', s.billingConfigSchema),
  checkout: e<typeof s.checkoutResultSchema, CheckoutInput>('POST /billing/checkout', s.checkoutResultSchema, 'tenant', 45_000),
  changePlan: e<typeof s.checkoutResultSchema, CheckoutInput>('POST /billing/change-plan', s.checkoutResultSchema, 'tenant', 45_000),
  verifyPayment: e('POST /billing/verify/:reference', s.verificationSchema, 'tenant', 45_000),
  cancelSubscription: e('POST /billing/cancel', msg),
  manageLink: e('GET /billing/manage-link', s.manageLinkSchema),
  validateCoupon: e<typeof s.couponSchema, CouponInput>('POST /billing/coupons/validate', s.couponSchema),
  addonPacks: e('GET /billing/addons/packs', arr(s.addonPackSchema)),
  addons: e('GET /billing/addons', arr(s.addonSchema)),
  buyAddon: e<typeof s.checkoutResultSchema, { code: string; units: number; couponCode?: string; billingEmail?: string }>('POST /billing/addons', s.checkoutResultSchema, 'tenant', 45_000),
  cancelAddon: e('POST /billing/addons/:id/cancel', s.addonCancelSchema),
  referrals: e('GET /billing/referrals', s.referralsSchema),
  applyReferral: e<typeof msg, { code: string }>('POST /billing/referrals/apply', msg),
  billingProfile: e('GET /billing/profile', s.billingProfileSchema),
  updateBillingProfile: e<typeof s.billingProfileSchema, { billingName?: string | null; billingAddress?: string | null; billingTaxId?: string | null; usageEmails?: boolean }>('PATCH /billing/profile', s.billingProfileSchema),
  invoices: e('GET /billing/invoices', arr(s.invoiceSchema)),
  invoice: e('GET /billing/invoices/:id', s.invoiceDetailSchema),
  emailInvoice: e('POST /billing/invoices/:id/email', msg),
};

export type EndpointName = keyof typeof endpoints;
type TypesOf<K extends EndpointName> = NonNullable<(typeof endpoints)[K]['__types']>;
export type ResponseOf<K extends EndpointName> = z.output<(typeof endpoints)[K]['schema']>;
export type BodyOf<K extends EndpointName> = TypesOf<K>['body'];
export type QueryOf<K extends EndpointName> = TypesOf<K>['query'];

export interface CallArgs<K extends EndpointName> {
  id?: string;
  body?: BodyOf<K>;
  query?: QueryOf<K>;
  signal?: AbortSignal;
  organizationId?: string;
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const REFERENCE_PATTERN = /^[A-Za-z0-9.=-]{1,100}$/;
export const isUuid = (value: string | null | undefined): value is string => !!value && UUID_PATTERN.test(value);
