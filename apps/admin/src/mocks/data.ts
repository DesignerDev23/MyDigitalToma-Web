import { accuracyLanguages, accuracySentiments, connectorCodes, queues, type StaffRole } from '@mdt/api/platform';

export const uid = (group: number, n: number) => `${String(group).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const newId = () => crypto.randomUUID();
export const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
export const now = () => new Date().toISOString();
const dayOf = (days: number) => `${ago(days).slice(0, 10)}T00:00:00.000Z`;
const monthStart = () => `${now().slice(0, 7)}-01T00:00:00.000Z`;
const pick = <T,>(list: readonly T[], i: number) => list[i % list.length]!;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const orgNames = ['Kola Foods', 'Lagos Transit', 'Harmattan Bank', 'Zuma Energy', 'Iroko Health', 'Delta Telecoms', 'Sahel Media', 'Obi Retail', 'Niger Logistics', 'Eko Hotels', 'Baobab Insurance', 'Calabar Coffee'];
const people = ['Ada Okafor', 'Musa Bello', 'Tunde Adeyemi', 'Ngozi Eze', 'Aisha Sani', 'Emeka Obi', 'Funmi Balogun', 'Ibrahim Yusuf', 'Chika Nwosu', 'Bola Ajayi', 'Halima Musa', 'Kemi Ojo'];

export function sampleScore(samples = 30) {
  const per = Math.round(samples / 3);
  const hit = Math.round(per * 0.8);
  return {
    samples,
    scored: samples - 1,
    errors: 1,
    sentimentAccuracy: 0.8,
    sentimentMacroF1: 0.79,
    languageAccuracy: 0.93,
    relevanceAccuracy: 0.9,
    perSentiment: Object.fromEntries(accuracySentiments.map((s) => [s, { support: per, precision: 0.8, recall: 0.8, f1: 0.8 }])),
    confusion: { positive: { positive: hit, neutral: per - hit }, negative: { negative: hit, neutral: per - hit }, neutral: { neutral: hit, positive: per - hit } },
  };
}
export const sampleMetrics = (languages: readonly string[] = accuracyLanguages, per = 6) => ({
  overall: sampleScore(languages.length * per),
  byLanguage: Object.fromEntries(languages.map((l) => [l, sampleScore(per)])),
});

export function createData() {
  const staff = (
    [
      ['super@example.com', 'Sade Admin', 'super_admin', true],
      ['support@example.com', 'Sola Support', 'support', true],
      ['finance@example.com', 'Femi Finance', 'finance', true],
      ['new@example.com', 'Nneka New', 'support', false],
    ] as Array<[string, string, StaffRole, boolean]>
  ).map(([email, full_name, role, totp_enabled], i) => ({ id: uid(1, i + 1), email, full_name, role, status: 'active', totp_enabled, created_at: ago(120 - i * 10), password: 'Password12345' }));

  const plans = (['starter', 'growth', 'enterprise'] as const).map((code, i) => ({
    id: uid(2, i + 1), code, name: code[0]!.toUpperCase() + code.slice(1), description: `${code} plan for monitoring teams.`, monthly_price_kobo: [2_500_000, 7_500_000, 25_000_000][i]!, currency: 'NGN', is_public: true, updated_at: ago(20),
    monthly_mentions: [1000, 5000, 25000][i]!, search_words: [5, 20, 100][i]!, seats: [3, 10, 50][i]!, allowed_sources: connectorCodes.slice(0, 3 + i * 2) as string[], check_frequency_minutes: [60, 30, 15][i]!,
    smart_searches_per_month: [10, 50, 200][i]!, ai_briefings_per_month: [5, 20, 100][i]!, exports_per_month: [10, 50, 200][i]!, history_retention_days: [90, 365, 730][i]!, competitors: [1, 5, 20][i]!, subscribers: 4,
  }));

  const orgs = range(64).map((i) => {
    const name = i < orgNames.length ? orgNames[i]! : `${pick(orgNames, i)} ${Math.floor(i / orgNames.length) + 1}`;
    const plan = pick(plans, i);
    return {
      id: uid(3, i + 1), name, slug: name.toLowerCase().replace(/ /g, '-'), status: i % 11 === 5 ? 'suspended' : 'active', country_code: 'NG', default_language: 'en', created_at: ago(i * 1.5 + 1),
      subscription_status: pick(['active', 'active', 'trialing', 'past_due', 'active', 'canceled', 'expired'], i), plan_code: plan.code as string, trial_ends_at: i % 7 === 2 ? ago(-7) : (null as string | null), current_period_end: ago(-20) as string | null,
      provider: i % 4 === 3 ? 'manual' : 'paystack', cancel_at_period_end: i % 7 === 5,
    };
  });
  const users = range(70).map((i) => {
    const full_name = pick(people, i) + (i >= people.length ? ` ${Math.floor(i / people.length) + 1}` : '');
    return {
      id: uid(4, i + 1), email: `${full_name.toLowerCase().replace(/ /g, '.')}@example.com`, full_name, status: i % 13 === 7 ? 'suspended' : 'active', email_verified_at: i % 9 === 4 ? (null as string | null) : ago(i + 1),
      totp_enabled: i % 3 === 0, failed_login_count: i % 10 === 3 ? 5 : 0, locked_until: i % 10 === 3 ? ago(-0.02) : (null as string | null), created_at: ago(i + 2),
    };
  });
  const memberships = orgs.flatMap((o, i) => [
    { id: uid(5, i * 2 + 1), organization_id: o.id, user_id: users[i]!.id, role: 'owner', status: 'active' },
    { id: uid(5, i * 2 + 2), organization_id: o.id, user_id: users[(i + 7) % users.length]!.id, role: pick(['admin', 'analyst', 'viewer'], i), status: 'active' },
  ]);
  const sessions = users.map((u, i) => ({ id: uid(6, i + 1), user_id: u.id, user_agent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', ip: `102.89.0.${i + 1}`, created_at: ago(2), last_used_at: ago(0.1), expires_at: ago(-12) }));
  const org = (i: number) => pick(orgs, i);
  const scoped = (i: number) => ({ organization_id: org(i).id, organization_name: org(i).name });

  const invitations = range(14).map((i) => ({ id: uid(7, i + 1), organization_id: org(i).id, email: `invitee${i + 1}@example.com`, role: pick(['admin', 'analyst', 'viewer'], i), expires_at: i % 4 === 3 ? ago(1) : ago(-5), accepted_at: i % 4 === 1 ? ago(1) : (null as string | null), revoked_at: i % 4 === 2 ? ago(1) : (null as string | null), created_at: ago(i + 2) }));
  const usage = orgs.flatMap((o, i) => ['monthly_mentions', 'smart_searches', 'ai_briefings', 'exports'].map((metric, m) => ({ organization_id: o.id, metric, used: m === 0 ? 200 + i * 13 : (i + m) % 9, period_start: monthStart() })));
  const quotas = [{ organization_id: org(0).id, metric: 'seats', limit_value: 8, updated_at: ago(3) }];
  const monitoring = new Map(orgs.map((o, i) => [o.id, {
    sources: connectorCodes.slice(0, 4).map((code, c) => ({ id: uid(8, i * 10 + c), connector_code: code as string, enabled: c !== 3, status: c === 2 ? 'limited' : 'connected', status_message: c === 2 ? 'Rate limited' : null, last_checked_at: ago(0.05) })),
    keywords: [{ id: uid(9, i * 2), phrase: o.name, kind: 'brand', language: 'en', country_code: 'NG' }, { id: uid(9, i * 2 + 1), phrase: `${o.name} recall`, kind: 'topic', language: 'en', country_code: 'NG' }],
    rssFeeds: [{ id: uid(10, i), url: `https://example.com/${o.slug}/feed`, title: `${o.name} newsroom`, enabled: true }],
    facebookPages: [{ id: uid(11, i), page_url: `https://facebook.com/${o.slug}`, page_name: o.name, enabled: true }],
    alerts: [{ id: uid(12, i), name: 'Negative spike', kind: 'negative_spike', phrase: null as string | null, threshold: 5, enabled: true }],
  }]));

  const grants = [{ id: uid(13, 1), organization_id: org(1).id, staff_id: staff[1]!.id, reason: 'Customer reported missing mentions', expires_at: ago(1), revoked_at: null as string | null, created_at: ago(1.01) }];
  const mentions = new Map(orgs.map((o, i) => [o.id, range(6).map((m) => ({ id: uid(14, i * 10 + m), source: pick(connectorCodes, m), title: `${o.name} in the news`, excerpt: `Coverage of ${o.name} this week from Lagos.`, sentiment: pick(accuracySentiments, m) as string, published_at: ago(m * 0.3) }))]));

  const invoices = range(70).map((i) => {
    const o = org(i);
    const plan = plans.find((p) => p.code === o.plan_code)!;
    const status = pick(['paid', 'paid', 'open', 'paid', 'void', 'draft'], i);
    return { id: uid(15, i + 1), number: `MDT-${String(1000 + i)}`, kind: pick(['subscription', 'renewal', 'addon', 'manual'], i), description: `${plan.name} plan`, discount_kobo: i % 5 === 0 ? 100_000 : 0, tax_kobo: Math.round(plan.monthly_price_kobo * 0.07), coupon_code: i % 5 === 0 ? 'LAUNCH10' : null, ...scoped(i), amount_kobo: plan.monthly_price_kobo, currency: 'NGN', status, provider: i % 4 === 3 ? 'manual' : 'paystack', provider_invoice_id: i % 4 === 3 ? null : `INV_${i}`, period_start: ago(i + 1), period_end: ago(i - 29), paid_at: status === 'paid' ? ago(i + 1) : (null as string | null), created_at: ago(i + 1) };
  });
  const webhooks = range(20).map((i) => ({ id: uid(16, i + 1), provider: 'paystack', event_id: `charge.success:${1000 + i}`, payload: i % 2 ? JSON.stringify({ event: 'charge.success', data: { amount: 2_500_000 } }) : { event: 'invoice.payment_failed', data: { reference: `ref-${i}` } }, processed_at: i % 6 === 0 ? null : ago(i), created_at: ago(i) }));
  const packs = [
    { id: uid(17, 1), code: 'extra-mentions', name: 'Extra mentions', description: '1,000 more mentions each month.', metric: 'monthly_mentions', quantity: 1000, price_kobo: 500_000, billing_type: 'monthly', duration_days: 30, is_public: true, created_at: ago(60), updated_at: ago(10), active_count: 4 },
    { id: uid(17, 2), code: 'extra-seats', name: 'Extra seats', description: 'Two more team seats.', metric: 'seats', quantity: 2, price_kobo: 300_000, billing_type: 'one_time', duration_days: 30, is_public: true, created_at: ago(40), updated_at: ago(10), active_count: 2 },
  ];
  const addons = range(8).map((i) => {
    const p = pick(packs, i);
    return { id: uid(18, i + 1), ...scoped(i), code: p.code, name: p.name, metric: p.metric, quantity: p.quantity, units: 1, renewal_price_kobo: p.price_kobo as number | null, billing_type: p.billing_type, auto_renew: p.billing_type === 'monthly', status: i < 6 ? 'active' : 'expired', starts_at: ago(10), ends_at: ago(i < 6 ? -20 : 1), renewal_attempts: 0, last_renewal_attempt_at: null as string | null, complimentary: i === 0 };
  });
  const coupons = [
    { id: uid(19, 1), code: 'LAUNCH10', description: 'Launch discount' as string | null, discount_type: 'percent', discount_value: 10, duration: 'once', applies_to: 'all', plan_codes: [] as string[], max_redemptions: 100 as number | null, first_purchase_only: true, expires_at: ago(-30) as string | null, enabled: true, created_by: staff[0]!.id, created_at: ago(50), updated_at: ago(50), redemptions: 3, discounted_kobo: '300000' as string | number },
    { id: uid(19, 2), code: 'PARTNER5K', description: null, discount_type: 'amount', discount_value: 500_000, duration: 'forever', applies_to: 'plans', plan_codes: ['growth'], max_redemptions: null, first_purchase_only: false, expires_at: null, enabled: false, created_by: staff[0]!.id, created_at: ago(80), updated_at: ago(20), redemptions: 0, discounted_kobo: 0 },
  ];
  const redemptions = range(3).map((i) => ({ id: uid(20, i + 1), coupon_id: coupons[0]!.id, ...scoped(i * 5), invoice_id: invoices[i * 5]!.id, discount_kobo: 100_000, created_at: ago(i + 2) }));
  const referrals = range(6).map((i) => ({ id: uid(21, i + 1), referrer_organization_id: org(i).id, referrer_name: org(i).name, referred_organization_id: org(i + 20).id, referred_name: org(i + 20).name, status: pick(['pending', 'rewarded', 'rejected'], i), rewarded_at: i % 3 === 1 ? ago(2) : null, created_at: ago(i + 3) }));
  const rewards = range(6).map((i) => ({ id: uid(22, i + 1), ...scoped(i), referral_id: (i % 2 ? referrals[i]!.id : null) as string | null, months: 1 + (i % 2), status: pick(['available', 'applied', 'applying', 'void'], i), applied_at: i % 4 === 1 ? ago(1) : null, last_error: i % 4 === 2 ? 'Provider timeout' : null, created_at: ago(i + 1) }));
  const commerce = { companyName: 'MyDigitalToma', companyAddress: 'Lagos, Nigeria', companyEmail: 'billing@example.com', companyPhone: '', companyRegistration: '', taxId: '', vatRateBps: 750, trialDays: null as number | null, trialPlanCode: 'growth', trialReminderHours: 24, renewalReminderDays: 3, referralsEnabled: true, referrerRewardMonths: 1, referredRewardMonths: 1, usageEmailsEnabled: true, billingEmailsEnabled: true };

  const connectors = connectorCodes.map((code, i) => ({ code: code as string, configured: code !== 'instagram', enabled: true, health: code === 'instagram' ? null : { connector_code: code as string, status: i === 4 ? 'limited' : i === 6 ? 'error' : 'connected', message: i === 6 ? 'Upstream returned 500' : (null as string | null), checked_at: ago(0.02) } }));
  const feeds = range(5).map((i) => ({ id: uid(23, i + 1), url: `https://news${i + 1}.example.com/rss`, title: `Sample News ${i + 1}` as string | null, enabled: i !== 4, last_fetched_at: ago(0.01) as string | null, last_error: i === 2 ? 'Feed timed out' : (null as string | null), created_at: ago(30) }));
  const runs = range(60).map((i) => {
    const status = i === 0 ? 'running' : pick(['completed', 'completed', 'failed', 'completed'], i);
    return { id: uid(24, i + 1), ...scoped(i), trigger: pick(['schedule', 'manual'], i), status, started_at: ago(i * 0.1) as string | null, finished_at: status === 'running' ? (null as string | null) : ago(i * 0.1 - 0.001), mentions_saved: status === 'failed' ? 0 : 12 + i, error_message: status === 'failed' ? 'Connector timeout' : (null as string | null), created_at: ago(i * 0.1) };
  });
  const searches = range(12).map((i) => ({ id: uid(25, i + 1), organization_id: org(i).id, query: `${org(i).name} reviews`, sites: ['tiktok.com', 'nairaland.com'], status: pick(['completed', 'failed', 'completed'], i), provider: 'serpapi', mentions_saved: i * 2, error_message: i % 3 === 1 ? 'No results' : null, created_by: users[i]!.id, started_at: ago(i), finished_at: ago(i - 0.001), created_at: ago(i) }));
  const competitors = range(10).map((i) => ({ id: uid(26, i + 1), ...scoped(i), name: `Rival ${i + 1}`, phrases: [`rival ${i + 1}`, `rival${i + 1}`], enabled: i % 5 !== 4, last_collected_at: ago(0.2), mentions: 40 + i * 7 }));
  const caps = [{ organization_id: null as string | null, organization_name: null as string | null, monthly_post_cap: 200_000, updated_at: ago(10) }, { ...scoped(0), monthly_post_cap: 20_000, updated_at: ago(4) }];

  const samples = accuracyLanguages.flatMap((language, l) => range(4).map((i) => ({ id: uid(27, l * 10 + i), code: `${language}-00${i + 1}`, language: language as string, text: `Sample ${language} text about Kola Foods number ${i + 1}.`, keyword: 'Kola Foods', expected_sentiment: pick(accuracySentiments, i) as string, expected_relevant: i !== 3, enabled: true, builtin: i !== 2, created_at: ago(40), updated_at: ago(40) })));
  const accuracyRuns = range(4).map((i) => ({ id: uid(28, i + 1), status: 'completed', model: 'gpt-sample', languages: [...accuracyLanguages] as string[], max_per_language: 4, sample_count: 20, processed_count: 20, metrics: sampleMetrics(accuracyLanguages, 4) as unknown, estimated_cost_usd_micros: '42000' as string | number, error_message: null as string | null, created_by: staff[0]!.id, started_at: ago(i * 7 + 1) as string | null, finished_at: ago(i * 7 + 0.99) as string | null, created_at: ago(i * 7 + 1) }));

  const mail = range(30).map((i) => {
    const status = pick(['sent', 'sent', 'failed', 'pending'], i);
    return { id: uid(29, i + 1), organization_id: org(i).id as string | null, to_email: users[i]!.email, template: pick(['alert', 'report_ready', 'verify_email', 'invoice'], i), status, attempts: status === 'failed' ? 5 : 1, last_error: status === 'failed' ? 'SMTP timeout' : (null as string | null), sent_at: status === 'sent' ? ago(i * 0.2) : (null as string | null), created_at: ago(i * 0.2) };
  });
  const reports = range(12).map((i) => {
    const status = pick(['completed', 'failed', 'completed', 'pending'], i);
    return { id: uid(30, i + 1), ...scoped(i), trigger: pick(['schedule', 'platform'], i), period_start: dayOf(60), period_end: dayOf(31), status, attempts: 1, error_message: status === 'failed' ? 'Render failed' : (null as string | null), delivered_at: status === 'completed' ? ago(i) : (null as string | null), created_at: ago(i), finished_at: status === 'pending' ? (null as string | null) : ago(i) };
  });
  const exports = range(12).map((i) => {
    const status = pick(['completed', 'failed', 'completed'], i);
    return { id: uid(31, i + 1), ...scoped(i), format: pick(['csv', 'xlsx'], i), status, row_count: status === 'failed' ? null : 300 + i, error_message: status === 'failed' ? 'Storage unavailable' : (null as string | null), created_at: ago(i * 0.5), finished_at: ago(i * 0.5 - 0.001) as string | null };
  });
  const failed: Record<string, Array<{ id: string; name: string; failedReason: string; timestamp: number }>> = Object.fromEntries(queues.map((q) => [q, []]));
  failed.mail = [{ id: '101', name: 'mail.deliver', failedReason: 'SMTP connection refused', timestamp: Date.now() - 3_600_000 }];
  failed.collection = [{ id: '102', name: 'collection.tick', failedReason: 'Connector timeout', timestamp: Date.now() - 7_200_000 }];
  const settings = { signupEnabled: true, collectionEnabled: true, analysisEnabled: true, autoMonthlyReportsEnabled: true, disabledConnectors: [] as string[] };
  const audit = range(60).map((i) => ({ id: uid(32, i + 1), organization_id: org(i).id as string | null, actor_type: i % 2 ? 'user' : 'platform', actor_id: i % 2 ? users[i]!.id : staff[0]!.id, action: pick(['platform.organization.update', 'keyword.create', 'platform.subscription.update', 'member.invite'], i), resource_type: 'organization', resource_id: org(i).id, ip: '102.89.1.1', metadata: i % 3 ? { reason: 'Customer request' } : JSON.stringify({ reason: 'Support ticket' }), created_at: ago(i * 0.25) }));
  const logins = range(40).map((i) => ({ id: uid(33, i + 1), actor_type: i % 5 === 0 ? 'platform' : 'customer', email: i % 5 === 0 ? staff[0]!.email : users[i]!.email, ip: `102.89.2.${i}`, succeeded: i % 6 !== 1, created_at: ago(i * 0.1) }));

  return { staff, plans, orgs, users, memberships, sessions, invitations, usage, quotas, monitoring, grants, mentions, invoices, webhooks, packs, addons, coupons, redemptions, referrals, rewards, commerce, connectors, feeds, runs, searches, competitors, caps, samples, accuracyRuns, mail, reports, exports, failed, settings, audit, logins };
}
export type MockData = ReturnType<typeof createData>;
export { dayOf, monthStart, range };
