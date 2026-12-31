import { z } from 'zod';

const id = z.string();
const str = z.string();
const nstr = z.string().nullish().transform((v) => v ?? null);
const ts = z.string();
const nts = nstr;
const bool = z.boolean();
const num = z.union([z.number(), z.string().min(1).transform(Number)]).pipe(z.number());
const nnum = num.nullish().transform((v) => v ?? null);
const list = <T extends z.ZodType>(item: T) => z.array(item).nullish().transform((v) => v ?? []);
const strings = list(z.string());

/** Known values are typed, but an unexpected new value does not break a whole screen. */
const choice = <const T extends readonly [string, ...string[]]>(...values: T) => z.string().meta({ values }).transform((v) => v as T[number]);

export const roles = ['owner', 'admin', 'analyst', 'viewer'] as const;
export const sentiments = ['positive', 'negative', 'neutral', 'mixed'] as const;
export const languages = ['en', 'ha', 'pcm', 'yo', 'ig', 'other'] as const;
export const discoveryMethods = ['official', 'rss', 'smart_search', 'apify'] as const;
export const analysisStatuses = ['pending', 'analyzed', 'unanalysed', 'skipped'] as const;
export const planCodes = ['starter', 'growth', 'enterprise'] as const;
export const smartSearchSites = ['facebook', 'instagram', 'tiktok'] as const;
export const metrics = ['monthly_mentions', 'search_words', 'seats', 'smart_searches', 'ai_briefings', 'exports', 'competitors'] as const;

export type Role = (typeof roles)[number];
export type Sentiment = (typeof sentiments)[number];
export type Language = (typeof languages)[number];
export type DiscoveryMethod = (typeof discoveryMethods)[number];
export type AnalysisStatus = (typeof analysisStatuses)[number];
export type PlanCode = (typeof planCodes)[number];
export type SmartSearchSite = (typeof smartSearchSites)[number];
export type Metric = (typeof metrics)[number];

const role = z.enum(roles);
const runStatus = choice('pending', 'running', 'completed', 'failed');
const fileStatus = choice('pending', 'generating', 'completed', 'failed');
const sentiment = choice(...sentiments);
const metric = choice(...metrics);

export const messageSchema = z.object({ message: str });

// Auth and account
export const userSchema = z.object({ id, email: str, fullName: str, emailVerified: bool, totpEnabled: bool });
export const registerResultSchema = z.object({ userId: id, organizationId: id, message: str });
export const loginResultSchema = z.object({ accessToken: str, user: userSchema });
export const sessionSchema = z.object({ id, user_agent: nstr, ip: nstr, created_at: ts, last_used_at: nts, expires_at: ts, revoked_at: nts });
export const totpSetupSchema = z.object({ secret: str, otpauthUrl: str });
export const workspaceSummarySchema = z.object({ id, name: str, slug: str, status: choice('active', 'suspended'), country_code: str, role });
export const privacyExportSchema = z.looseObject({ exportedAt: ts, user: z.looseObject({}), organizations: z.array(z.looseObject({})) });

// Workspace
export const organizationCreatedSchema = z.object({ organizationId: id });
export const organizationSchema = z.object({
  id,
  name: str,
  slug: str,
  status: str,
  country_code: str,
  default_language: nstr,
  brand_name: nstr,
  website: nstr,
  industry: nstr,
  timezone: z.string().nullish().transform((v) => v || 'Africa/Lagos'),
  languages: strings,
  onboarding_completed_at: nts,
  auto_monthly_reports: bool.nullish().transform((v) => v ?? false),
});
export const membershipSchema = z.object({ id, role, status: str, created_at: ts, user_id: id, email: str, full_name: str });
export const invitationSchema = z.object({ id, email: str, role, expires_at: ts, accepted_at: nts, revoked_at: nts, created_at: ts });
export const invitationAcceptedSchema = z.object({ organizationId: id, message: str });
export const auditEntrySchema = z.object({
  id,
  actor_type: choice('customer', 'platform', 'system'),
  actor_id: nstr,
  action: str,
  resource_type: nstr,
  resource_id: nstr,
  created_at: ts,
});
export const notificationSchema = z.object({
  id,
  type: str,
  title: str,
  body: nstr,
  metadata: z.record(z.string(), z.unknown()).nullish().transform((v) => v ?? {}),
  read_at: nts,
  created_at: ts,
});

// Setup
export const keywordSchema = z.object({
  id,
  phrase: str,
  kind: z.enum(['include', 'exclude']),
  exact_phrase: bool,
  language: nstr,
  country_code: nstr,
  created_at: nts,
  updated_at: nts,
});
const sourceStatus = choice('connected', 'not_set_up', 'limited', 'error');
export const sourceSchema = z.object({ id, connector_code: str, enabled: bool, status: sourceStatus, status_message: nstr, last_checked_at: nts });
export const sourceCheckSchema = z.object({ id, connectorCode: str, status: sourceStatus, message: nstr });
export const rssFeedSchema = z.object({ id, organization_id: nstr, url: str, title: nstr, enabled: bool, last_fetched_at: nts, last_error: nstr, created_at: nts });
export const facebookPageSchema = z.object({ id, page_url: str, page_name: nstr, enabled: bool, created_at: nts, updated_at: nts });
export const collectionStartedSchema = z.object({ id, status: runStatus });
export const collectionRunSchema = z.object({
  id,
  trigger: choice('manual', 'schedule'),
  status: runStatus,
  started_at: nts,
  finished_at: nts,
  mentions_saved: num.nullish().transform((v) => v ?? 0),
  error_message: nstr,
  created_at: ts,
});
export const collectionRunDetailSchema = collectionRunSchema.extend({
  logs: list(z.object({ id, connector_code: nstr, level: choice('info', 'warn', 'error'), message: str, created_at: ts })),
});
export const collectionScheduleModes = ['plan', 'interval', 'daily'] as const;
export const collectionSettingsSchema = z.object({
  enabled: bool,
  scheduleMode: choice(...collectionScheduleModes),
  intervalMinutes: nnum,
  dailyTime: nstr,
  timezone: str,
  planFrequencyMinutes: num,
  effectiveIntervalMinutes: nnum,
  platformEnabled: bool,
  lastRunAt: nts,
  nextRunAt: nts,
});

// Mentions and analysis
export const mentionSchema = z.object({
  id,
  source: str,
  canonical_url: nstr,
  title: nstr,
  excerpt: nstr,
  author: nstr,
  published_at: nts,
  language: nstr,
  country_code: nstr,
  discovery_method: choice(...discoveryMethods),
  coverage: choice('full', 'partial'),
  analysis_status: choice(...analysisStatuses),
  relevant: bool.nullish().transform((v) => v ?? null),
  sentiment: sentiment.nullish().transform((v) => v ?? null),
  topic: nstr,
  entities: strings,
  summary: nstr,
  analyzed_at: nts,
  analysis_error: nstr,
  bookmarked_at: nts,
  tags: strings,
  corrected_fields: strings,
  created_at: ts,
});
export const mentionPageSchema = z.object({ items: z.array(mentionSchema), nextCursor: nstr });
const correctionValue = z.union([z.string(), z.boolean(), z.number()]).nullish().transform((v) => v ?? null);
export const correctionSchema = z.object({ id, field: str, previous_value: correctionValue, new_value: correctionValue, user_id: nstr, created_at: ts });
export const mentionDetailSchema = mentionSchema.extend({ corrections: list(correctionSchema) });
export const bookmarkResultSchema = z.object({ id, bookmarked_at: nts });
export const tagsResultSchema = z.object({ id, tags: strings });
export const analysisStateSchema = z.object({ configured: bool, analysisModel: nstr, briefingModel: nstr, pending: num, analyzed: num, unanalysed: num });
export const analysisRunSchema = analysisStateSchema.extend({ processed: num });

// Dashboard and insights
const sentimentCount = z.object({ sentiment: nstr, count: num });
const topicCount = z.object({ topic: nstr, count: num });
const sourceCount = z.object({ source: str, count: num });
const trendPoint = z.object({ day: str, count: num });
export const dashboardSchema = z.object({
  totals: z.object({ mentions: num, analyzed: num, pending: num, bookmarked: num, relevant: num }),
  sentiment: z.array(sentimentCount),
  topics: z.array(topicCount),
  trend: z.array(trendPoint),
  topSources: z.array(sourceCount),
  recent: z.array(z.object({ id, source: str, canonical_url: nstr, title: nstr, excerpt: nstr, sentiment: nstr, topic: nstr, published_at: nts, created_at: ts })),
  lastRun: z.object({ id, status: runStatus, mentions_saved: num.nullish().transform((v) => v ?? 0), started_at: nts, finished_at: nts, created_at: ts }).nullable(),
});
export const insightsSchema = z.object({
  totals: z.object({ mentions: num, analyzed: num, relevant: num }),
  sentiment: z.array(sentimentCount),
  topics: z.array(topicCount),
  languages: z.array(z.object({ language: nstr, count: num })),
  sources: z.array(sourceCount),
  authors: z.array(z.object({ author: nstr, count: num })),
  discovery: z.array(z.object({ discovery_method: str, count: num })),
  trend: z.array(trendPoint),
});

// Competitors
export const competitorSchema = z.object({ id, name: str, phrases: strings, website: nstr, enabled: bool, last_collected_at: nts, created_at: ts, updated_at: nts });
export const competitorListSchema = z.object({ limit: num, used: num, competitors: z.array(competitorSchema.extend({ mentions: num })) });
export const competitorCollectSchema = z.object({ status: str, message: str });
export const competitorMentionSchema = z.object({
  id,
  source: str,
  url: nstr,
  title: nstr,
  excerpt: nstr,
  author: nstr,
  published_at: nts,
  analysis_status: choice(...analysisStatuses),
  relevant: bool.nullish().transform((v) => v ?? null),
  sentiment: nstr,
  topic: nstr,
  summary: nstr,
  created_at: ts,
});
export const comparisonSchema = z.object({
  days: num,
  source: nstr,
  totalMentions: num,
  brands: z.array(
    z.object({
      id,
      name: str,
      own: bool,
      mentions: num,
      shareOfVoice: num,
      previousMentions: num,
      changePercent: nnum,
      sentiment: z.object({ positive: num, negative: num, neutral: num, mixed: num }),
      netSentiment: nnum,
      sources: z.array(z.object({ source: str, mentions: num })),
      topTopics: z.array(z.object({ topic: str, mentions: num })),
    }),
  ),
  trend: z.array(z.object({ day: str }).catchall(num)),
});

// Intelligence
export const briefingSchema = z.object({ id, title: str, body: str, period_start: ts, period_end: ts, model: nstr, created_at: ts });
export const smartSearchResultSchema = z.object({ id, status: runStatus, provider: nstr, mentionsSaved: num, query: str, sites: strings });
export const smartSearchRunSchema = z.object({ id, query: str, sites: strings, status: runStatus, provider: nstr, mentions_saved: num.nullish().transform((v) => v ?? 0), error_message: nstr, created_at: ts, finished_at: nts });
export const alertSchema = z.object({
  id,
  name: str,
  kind: z.enum(['watched_word', 'negative_spike']),
  phrase: nstr,
  threshold: nnum,
  email_enabled: bool,
  in_app_enabled: bool,
  enabled: bool,
  created_at: nts,
  updated_at: nts,
});
export const alertEventSchema = z.object({ id, alert_id: id, mention_id: nstr, title: str, body: nstr, created_at: ts });
export const alertEvaluationSchema = z.object({ fired: num });

// Output
export const reportSchema = z.object({
  id,
  kind: str,
  trigger: choice('manual', 'schedule', 'platform'),
  period_start: ts,
  period_end: ts,
  status: fileStatus,
  error_message: nstr,
  delivered_at: nts,
  created_at: ts,
  finished_at: nts,
});
export const reportSettingsSchema = z.object({ autoMonthlyReports: bool, platformEnabled: bool, schedule: nstr });
export const exportSchema = z.object({ id, format: choice('csv', 'xlsx'), status: fileStatus, row_count: nnum, error_message: nstr, created_at: ts, finished_at: nts });

// Subscription and billing
export const subscriptionSchema = z.object({
  id,
  status: choice('trialing', 'active', 'past_due', 'canceled', 'expired'),
  trial_ends_at: nts,
  current_period_start: nts,
  current_period_end: nts,
  cancel_at_period_end: bool,
  provider: str,
  plan_code: str,
  plan_name: str,
  monthly_price_kobo: num,
  recurring_amount_kobo: nnum,
  currency: str,
});
const used = num.nullish().transform((v) => v ?? 0);
export const usageSchema = z.object({
  periodStart: str,
  limits: z.object({
    monthly_mentions: num,
    search_words: num,
    seats: num,
    smart_searches: num,
    ai_briefings: num,
    exports: num,
    competitors: used,
    addons: z.record(z.string(), num).nullish().transform((v) => v ?? {}),
    allowed_sources: strings,
    check_frequency_minutes: num,
    history_retention_days: num,
  }),
  used: z.object({ monthly_mentions: used, smart_searches: used, ai_briefings: used, exports: used }),
  costs: list(z.object({ provider: str, estimated_cost_usd_micros: num })),
});
export const billingConfigSchema = z.object({ provider: choice('paystack', 'stub'), configured: bool, mode: choice('test', 'live'), publicKey: nstr, currency: str });
export const checkoutResultSchema = z.object({
  provider: str,
  sessionId: str,
  reference: nstr,
  checkoutUrl: nstr,
  accessCode: nstr,
  amountKobo: nnum,
  discountKobo: nnum,
  activated: bool.optional(),
  invoiceId: id.optional(),
});
export const verificationSchema = z.object({ reference: str, status: str, activated: bool });
export const manageLinkSchema = z.object({ link: str });
export const couponSchema = z.object({
  code: str,
  description: nstr,
  discountType: choice('percent', 'amount'),
  discountValue: num,
  duration: choice('once', 'forever'),
  subtotalKobo: num,
  discountKobo: num,
  totalKobo: num,
  renewalKobo: nnum,
});
const billingType = choice('one_time', 'monthly');
export const addonPackSchema = z.object({ id, code: str, name: str, description: nstr, metric, quantity: num, price_kobo: num, currency: str, billing_type: billingType, duration_days: nnum });
export const addonSchema = z.object({
  id,
  organization_id: id,
  code: str,
  name: str,
  metric,
  quantity: num,
  units: num,
  renewal_price_kobo: nnum,
  billing_type: billingType,
  auto_renew: bool,
  status: choice('active', 'expired', 'revoked'),
  starts_at: ts,
  ends_at: nts,
  renewal_attempts: used,
  complimentary: bool.nullish().transform((v) => v ?? false),
});
export const addonCancelSchema = z.object({ message: str, endsAt: nts });
export const referralsSchema = z.object({
  enabled: bool,
  code: str,
  link: str,
  referrerRewardMonths: num,
  referredRewardMonths: num,
  referredBy: z.object({ status: str }).nullish().transform((v) => v ?? null),
  referrals: z.array(z.object({ id, organization_name: str, status: choice('pending', 'rewarded', 'rejected'), rewarded_at: nts, created_at: ts })),
  rewards: z.array(z.object({ id, months: num, status: choice('available', 'applying', 'applied', 'void'), applied_at: nts, created_at: ts })),
});
export const billingProfileSchema = z.object({ billing_name: nstr, billing_address: nstr, billing_tax_id: nstr, usage_emails: bool.nullish().transform((v) => v ?? true) });
const invoiceKind = choice('subscription', 'renewal', 'addon', 'manual');
const invoiceStatus = choice('draft', 'open', 'paid', 'void');
export const invoiceSchema = z.object({
  id,
  number: nstr,
  kind: invoiceKind,
  description: nstr,
  amount_kobo: num,
  subtotal_kobo: nnum,
  discount_kobo: used,
  tax_kobo: used,
  coupon_code: nstr,
  payment_method: nstr,
  currency: str,
  status: invoiceStatus,
  provider: str,
  provider_invoice_id: nstr,
  period_start: nts,
  period_end: nts,
  paid_at: nts,
  created_at: ts,
  pdf_url: nstr,
});
export const invoiceDetailSchema = z.object({
  id,
  kind: invoiceKind,
  number: nstr,
  status: invoiceStatus,
  issuedAt: ts,
  seller: z.object({ name: nstr, address: nstr, email: nstr, phone: nstr, registration: nstr, taxId: nstr }),
  buyer: z.object({ name: nstr, email: nstr, address: nstr, taxId: nstr }),
  lines: z.array(z.object({ description: str, amountKobo: num })),
  periodStart: nts,
  periodEnd: nts,
  subtotalKobo: num,
  discountKobo: used,
  couponCode: nstr,
  taxKobo: used,
  taxRateBps: used,
  totalKobo: num,
  currency: str,
  paymentReference: nstr,
  paymentMethod: nstr,
});

type Out<S extends z.ZodType> = z.output<S>;
export type User = Out<typeof userSchema>;
export type Session = Out<typeof sessionSchema>;
export type WorkspaceSummary = Out<typeof workspaceSummarySchema>;
export type Organization = Out<typeof organizationSchema>;
export type Membership = Out<typeof membershipSchema>;
export type Invitation = Out<typeof invitationSchema>;
export type AuditEntry = Out<typeof auditEntrySchema>;
export type AppNotification = Out<typeof notificationSchema>;
export type Keyword = Out<typeof keywordSchema>;
export type Source = Out<typeof sourceSchema>;
export type RssFeed = Out<typeof rssFeedSchema>;
export type FacebookPage = Out<typeof facebookPageSchema>;
export type CollectionRun = Out<typeof collectionRunSchema>;
export type CollectionRunDetail = Out<typeof collectionRunDetailSchema>;
export type CollectionScheduleMode = (typeof collectionScheduleModes)[number];
export type CollectionSettings = Out<typeof collectionSettingsSchema>;
export type Mention = Out<typeof mentionSchema>;
export type MentionDetail = Out<typeof mentionDetailSchema>;
export type AnalysisState = Out<typeof analysisStateSchema>;
export type Dashboard = Out<typeof dashboardSchema>;
export type Insights = Out<typeof insightsSchema>;
export type Competitor = Out<typeof competitorSchema>;
export type CompetitorList = Out<typeof competitorListSchema>;
export type CompetitorMention = Out<typeof competitorMentionSchema>;
export type Comparison = Out<typeof comparisonSchema>;
export type Briefing = Out<typeof briefingSchema>;
export type SmartSearchRun = Out<typeof smartSearchRunSchema>;
export type Alert = Out<typeof alertSchema>;
export type AlertEvent = Out<typeof alertEventSchema>;
export type Report = Out<typeof reportSchema>;
export type ReportSettings = Out<typeof reportSettingsSchema>;
export type ExportJob = Out<typeof exportSchema>;
export type Subscription = Out<typeof subscriptionSchema>;
export type Usage = Out<typeof usageSchema>;
export type BillingConfig = Out<typeof billingConfigSchema>;
export type CheckoutResult = Out<typeof checkoutResultSchema>;
export type Coupon = Out<typeof couponSchema>;
export type AddonPack = Out<typeof addonPackSchema>;
export type Addon = Out<typeof addonSchema>;
export type Referrals = Out<typeof referralsSchema>;
export type BillingProfile = Out<typeof billingProfileSchema>;
export type Invoice = Out<typeof invoiceSchema>;
export type InvoiceDetail = Out<typeof invoiceDetailSchema>;
