import { z } from 'zod';
import { UUID_PATTERN } from '../endpoints';
import { rules } from '../validation';
import { accuracyLanguages, accuracySentiments, connectorCodes, staffRoles, subscriptionStatuses, usageMetrics } from './schemas';

export const planCodes = ['starter', 'growth', 'enterprise'] as const;
export const quotaMetrics = ['monthly_mentions', 'search_words', 'seats', 'smart_searches', 'ai_briefings', 'exports', 'competitors'] as const;
export type PlanCode = (typeof planCodes)[number];
export type QuotaMetric = (typeof quotaMetrics)[number];

const text = (min: number, max: number) => z.string().trim().min(min, `Enter at least ${min} characters`).max(max, `Use no more than ${max} characters`);
const upTo = (max: number) => z.string().trim().max(max, `Use no more than ${max} characters`);
const int = (min: number, max = 2_147_483_647) => z.number('Enter a number').int('Enter a whole number').min(min, `Use ${min.toLocaleString('en-NG')} or more`).max(max, `Use ${max.toLocaleString('en-NG')} or less`);
const uuid = z.string().regex(UUID_PATTERN, 'Choose an option');
const url = (max: number) => z.string().trim().max(max, `Use no more than ${max} characters`).pipe(z.url({ protocol: /^https?$/, error: 'Enter a full web address' }));
const bool = z.boolean();

export const platformRules = {
  reason: text(3, 300),
  datetime: z.iso.datetime({ error: 'Enter a valid date and time' }),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a month'),
  planCode: z.enum(planCodes, 'Choose a plan'),
  metric: z.enum(quotaMetrics, 'Choose a metric'),
  connector: z.enum(connectorCodes, 'Choose a connector'),
  addonCode: z.string().regex(/^[a-z0-9-]{2,50}$/, 'Use 2 to 50 lowercase letters, numbers or hyphens'),
  text,
  upTo,
  int,
  uuid,
  url,
};
const { reason, datetime, month, planCode, metric, connector, addonCode } = platformRules;

const pack = {
  name: text(2, 80),
  description: text(2, 500),
  metric,
  quantity: int(1, 10_000_000),
  priceKobo: int(1, 1_000_000_000),
  billingType: z.enum(['one_time', 'monthly']),
  durationDays: int(1, 366),
  isPublic: bool,
};
const coupon = {
  description: upTo(300),
  discountType: z.enum(['percent', 'amount']),
  discountValue: int(1, 1_000_000_000),
  duration: z.enum(['once', 'forever']),
  appliesTo: z.enum(['all', 'plans', 'addons']),
  planCodes: z.array(planCode).max(3),
  maxRedemptions: int(1).nullable(),
  firstPurchaseOnly: bool,
  expiresAt: datetime.nullable(),
  enabled: bool,
};
const sample = {
  language: z.enum(accuracyLanguages, 'Choose a language'),
  text: text(5, 2000),
  keyword: text(2, 120),
  expectedSentiment: z.enum(accuracySentiments, 'Choose a sentiment'),
  expectedRelevant: bool,
  enabled: bool,
};
const percentCheck = (v: { discountType?: string; discountValue?: number }) => v.discountType !== 'percent' || (v.discountValue ?? 0) <= 100;
const percentError = { message: 'Percent discounts are between 1 and 100', path: ['discountValue'] };

const s = z.strictObject;

/** Every request body the admin console sends. Unknown keys are rejected. */
export const bodies = {
  login: s({ email: rules.email, password: rules.password, totpCode: rules.code.optional() }),
  totpConfirm: s({ code: rules.code }),
  ownPassword: s({ currentPassword: rules.newPassword, newPassword: rules.newPassword }),

  suspend: s({ reason: reason.optional() }),
  orgUpdate: s({ name: text(2, 120), brandName: text(1, 120), website: url(300).nullable(), industry: upTo(120).nullable(), countryCode: z.string().regex(/^[A-Za-z]{2}$/, 'Use a 2-letter country code'), timezone: text(1, 80), autoMonthlyReports: bool }).partial(),
  confirmDelete: s({ confirm: z.string().min(1).max(200), reason }),
  reason: s({ reason }),
  memberAdd: s({ userId: uuid, role: z.enum(['owner', 'admin', 'analyst', 'viewer']) }),
  memberUpdate: s({ role: z.enum(['admin', 'analyst', 'viewer']) }),
  transferOwner: s({ userId: uuid }),
  subscription: s({ planCode: planCode.optional(), status: z.enum(subscriptionStatuses).optional(), currentPeriodEnd: datetime.optional(), trialEndsAt: datetime.nullable().optional(), cancelAtPeriodEnd: bool.optional(), reason }),
  extendTrial: s({ days: int(1, 90), reason }),
  manualInvoice: s({ amountKobo: int(1, 2_000_000_000), planCode: planCode.optional(), status: z.enum(['open', 'paid']), months: int(1, 12), activate: bool }).refine((v) => !v.activate || v.status === 'paid', { message: 'Only a paid invoice can activate a subscription', path: ['activate'] }),
  grantAddon: s({ code: addonCode, units: int(1, 10), days: int(1, 3660), reason }),
  grantReward: s({ months: int(1, 12), reason }),
  quota: s({ metric, limitValue: int(0) }),
  usage: s({ metric: z.enum(usageMetrics), used: int(0) }),
  xCap: s({ monthlyPostCap: int(0, 1_000_000) }),
  enabled: s({ enabled: bool }),
  requeue: s({ scope: z.enum(['failed', 'all']), limit: int(1, 1000) }),

  userStatus: s({ status: z.enum(['active', 'suspended']) }),
  userProfile: s({ fullName: text(2, 120) }),
  grant: s({ organizationId: uuid, reason }),

  invoice: s({ status: z.enum(['open', 'paid', 'void']) }),
  plan: s({ name: text(2, 80), description: text(2, 500), monthlyPriceKobo: int(0), isPublic: bool, monthlyMentions: int(0), searchWords: int(0), seats: int(1), allowedSources: z.array(z.string().min(1)), checkFrequencyMinutes: int(1), smartSearchesPerMonth: int(0), aiBriefingsPerMonth: int(0), exportsPerMonth: int(0), historyRetentionDays: int(1), competitors: int(0, 100) }).partial(),
  packCreate: s({ code: addonCode, ...pack, durationDays: pack.durationDays.optional(), isPublic: bool.optional() }),
  packUpdate: s(pack).partial(),
  couponCreate: s({ code: rules.couponCode, ...coupon }).partial().required({ code: true, discountType: true, discountValue: true }).refine(percentCheck, percentError),
  couponUpdate: s(coupon).partial().refine(percentCheck, percentError),
  commerceSettings: s({
    companyName: text(2, 120), companyAddress: upTo(300), companyEmail: z.union([z.literal(''), z.email('Enter a valid email address')], 'Enter a valid email address'), companyPhone: upTo(40), companyRegistration: upTo(60), taxId: upTo(60),
    vatRateBps: int(0, 5000), trialDays: int(1, 90).nullable(), trialPlanCode: planCode, trialReminderHours: int(1, 168), renewalReminderDays: int(1, 14),
    referralsEnabled: bool, referrerRewardMonths: int(0, 12), referredRewardMonths: int(0, 12), usageEmailsEnabled: bool, billingEmailsEnabled: bool,
  }).partial(),

  connectorCheck: s({ organizationId: uuid.optional() }),
  cacheClear: s({ connector: connector.optional() }),
  feedCreate: s({ url: url(1000), title: text(1, 200).optional() }),
  feedUpdate: s({ title: text(1, 200).optional(), enabled: bool.optional() }),

  sampleCreate: s({ ...sample, expectedRelevant: bool.optional(), enabled: bool.optional() }),
  sampleUpdate: s(sample).partial(),
  accuracyRun: s({ languages: z.array(z.enum(accuracyLanguages)).min(1, 'Choose at least one language').optional(), maxPerLanguage: int(1, 100) }),

  announcement: s({ title: text(3, 120), body: text(3, 2000), organizationIds: z.array(uuid).min(1, 'Choose at least one workspace').max(1000).optional(), email: bool }),
  report: s({ organizationId: uuid, month: month.optional() }),
  schedule: s({ month: month.optional() }),

  settings: s({ signupEnabled: bool, collectionEnabled: bool, analysisEnabled: bool, autoMonthlyReportsEnabled: bool, disabledConnectors: z.array(connector) }).partial(),
  staffCreate: s({ email: rules.email, password: rules.newPassword, fullName: text(2, 120), role: z.enum(staffRoles) }),
  staffUpdate: s({ status: z.enum(['active', 'suspended']).optional(), role: z.enum(staffRoles).optional() }),
  staffProfile: s({ fullName: text(2, 120).optional(), password: rules.newPassword.optional() }),
};

export type BodyName = keyof typeof bodies;
export type Body<K extends BodyName> = z.input<(typeof bodies)[K]>;
