import { bodies, platformEndpoints, queues, type BodyName, type PlatformEndpoint, type StaffRole } from '@mdt/api/platform';
import { http, HttpResponse } from 'msw';
import { canCall } from '../permissions/permissions';
import { ago, createData, dayOf, monthStart, newId, now, range, sampleMetrics } from './data';

/** Development and test stand-in for the platform API. Never bundled in production. */
export const MOCK_PASSWORD = 'Password12345';
export const MOCK_CODE = '123456';

const base = '*/api/v1';

export function createMockState(options: { role?: StaffRole; persisted?: boolean } = {}) {
  const db = createData();
  const store = options.persisted ? window.localStorage : null;
  let session: string | null = options.role ? db.staff.find((s) => s.role === options.role)!.id : null;
  return {
    db,
    get session() {
      return store ? store.getItem('mock-admin-session') : session;
    },
    set session(id: string | null) {
      session = id;
      if (id) store?.setItem('mock-admin-session', id);
      else store?.removeItem('mock-admin-session');
    },
    calls: [] as string[],
    bodies: [] as Array<{ name: PlatformEndpoint; body: unknown }>,
  };
}
export type MockState = ReturnType<typeof createMockState>;

class Fail extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}
const fail = (status: number, code: string, message: string): never => {
  throw new Fail(status, code, message);
};
const error = (status: number, code: string, message: string) => HttpResponse.json({ error: { code, message } }, { status });
const ok = (body: unknown, status = 200) => HttpResponse.json(body as never, { status });
const token = (sub: string) => `h.${btoa(JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + 600 }))}.s`;
const done = { message: 'Done' };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
interface Ctx { id: string; sub: string; body: Any; q: URLSearchParams; me: MockState['db']['staff'][number] }

const find = <T extends { id: string }>(list: T[], id: string, what = 'Record'): T => list.find((x) => x.id === id) ?? fail(404, 'NOT_FOUND', `${what} not found`);
const drop = <T,>(list: T[], match: (x: T) => boolean) => {
  for (let i = list.length - 1; i >= 0; i--) if (match(list[i]!)) list.splice(i, 1);
};
const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const apply = <T extends object>(row: T, body: Record<string, unknown>, map: Record<string, string> = {}) => {
  for (const [k, v] of Object.entries(body)) (row as Any)[map[k] ?? snake(k)] = v;
  return row;
};

function page<T>(list: T[], q: URLSearchParams, search?: (x: T) => string, total = false) {
  const org = q.get('organizationId');
  const status = q.get('status');
  const term = q.get('q')?.toLowerCase();
  const rows = list.filter((x: Any) => (!org || x.organization_id === org || x.referrer_organization_id === org || x.referred_organization_id === org) && (!status || x.status === status) && (!term || !search || search(x).toLowerCase().includes(term)));
  const offset = Number(q.get('offset') ?? 0);
  const out = rows.slice(offset, offset + Number(q.get('limit') ?? 50));
  return total ? out.map((x) => ({ ...x, total: rows.length })) : out;
}

export function createHandlers(state: MockState) {
  const db = state.db;
  const track = (r: Request) => state.calls.push(`${r.method} ${new URL(r.url).pathname.replace('/api/v1', '')}`);
  const me = () => db.staff.find((s) => s.id === state.session);
  const publicStaff = (s: (typeof db.staff)[number]) => ({ id: s.id, email: s.email, full_name: s.full_name, role: s.role, status: s.status, totp_enabled: s.totp_enabled, created_at: s.created_at });
  const staffView = (s: (typeof db.staff)[number]) => ({ id: s.id, email: s.email, fullName: s.full_name, role: s.role });
  const orgRow = (o: (typeof db.orgs)[number], role: StaffRole) => ({ id: o.id, name: o.name, slug: o.slug, status: o.status, country_code: o.country_code, created_at: o.created_at, subscription_status: role === 'support' ? null : o.subscription_status, plan_code: role === 'support' ? null : o.plan_code });
  const userRow = (u: (typeof db.users)[number]) => ({ id: u.id, email: u.email, full_name: u.full_name, status: u.status, email_verified_at: u.email_verified_at, totp_enabled: u.totp_enabled, locked_until: u.locked_until, created_at: u.created_at });
  const org = (id: string) => find(db.orgs, id, 'Organization');
  const user = (id: string) => find(db.users, id, 'User');
  const member = (id: string) => find(db.staff, id, 'Staff');
  const mon = (id: string) => db.monitoring.get(org(id).id)!;
  const hasGrant = (c: Ctx) => c.me.role !== 'support' || db.grants.some((g) => g.organization_id === c.id && g.staff_id === c.me.id && !g.revoked_at && Date.parse(g.expires_at) > Date.now());
  const needGrant = (c: Ctx) => hasGrant(c) || fail(403, 'FORBIDDEN', 'An active support access grant is required');
  const days = (q: URLSearchParams) => Number(q.get('days') ?? 30);
  const series = (n: number) => range(Math.min(n, 90)).reverse().map((i) => ({ i, day: dayOf(i).slice(0, 10) }));
  const plan = (code: string) => db.plans.find((p) => p.code === code)!;
  const startRun = (orgId: string, trigger = 'platform') => {
    const o = org(orgId);
    if (db.runs.some((r) => r.organization_id === orgId && (r.status === 'pending' || r.status === 'running'))) fail(409, 'CONFLICT', 'A collection run is already in progress');
    const run = { id: newId(), organization_id: o.id, organization_name: o.name, trigger, status: 'pending', started_at: null, finished_at: null, mentions_saved: 0, error_message: null, created_at: now() };
    db.runs.unshift(run);
    return { id: run.id, status: run.status };
  };
  const advance = (r: (typeof db.runs)[number]) => {
    if (r.status === 'pending') Object.assign(r, { status: 'running', started_at: now() });
    else if (r.status === 'running') Object.assign(r, { status: 'completed', finished_at: now(), mentions_saved: 18 });
  };
  const trend = () => db.accuracyRuns.filter((r) => r.status === 'completed').slice(0, 10).map((r) => ({ id: r.id, model: r.model, sample_count: r.sample_count, metrics: r.metrics, finished_at: r.finished_at }));
  const finishAccuracy = (r: (typeof db.accuracyRuns)[number]) => {
    if (r.status !== 'pending' && r.status !== 'running') return;
    r.status = 'running';
    r.started_at ??= now();
    r.processed_count = Math.min(r.sample_count, r.processed_count + Math.ceil(r.sample_count / 3));
    if (r.processed_count >= r.sample_count) Object.assign(r, { status: 'completed', finished_at: now(), metrics: sampleMetrics(r.languages, Math.max(1, Math.round(r.sample_count / r.languages.length))), estimated_cost_usd_micros: r.sample_count * 2000 });
  };

  const h: Record<PlatformEndpoint, (c: Ctx) => unknown> = {
    authMe: (c) => ({ ...staffView(c.me), totpEnabled: c.me.totp_enabled }),
    me: (c) => publicStaff(c.me),
    changePassword: (c) => {
      if (c.body.currentPassword !== c.me.password) fail(401, 'UNAUTHORIZED', 'Current password is incorrect');
      c.me.password = c.body.newPassword;
      return { message: 'Password changed' };
    },
    metrics: () => ({ organizations: db.orgs.length, users: db.users.length, mentions: 184_220, failedCollectionRuns: db.runs.filter((r) => r.status === 'failed').length }),
    trends: (c) => series(days(c.q)).map(({ i, day }) => ({ day, organizations: (i * 7) % 5, users: ((i * 3) % 8) + 1, mentions: 4000 + ((i * 977) % 2500) })),

    searchOrganizations: (c) => page(db.orgs.map((o) => orgRow(o, c.me.role)), c.q, (o) => `${o.name} ${o.slug}`, true),
    organizations: (c) => db.orgs.slice(0, 200).map((o) => orgRow(o, c.me.role)),
    organization: (c) => {
      const o = org(c.id);
      needGrant(c);
      return {
        organization: { ...orgRow(o, c.me.role), default_language: o.default_language, trial_ends_at: o.trial_ends_at, current_period_end: o.current_period_end },
        members: db.memberships.filter((m) => m.organization_id === o.id).map((m) => {
          const u = user(m.user_id);
          return { role: m.role, status: m.status, user_id: u.id, email: u.email, full_name: u.full_name, user_status: u.status };
        }),
        usage: db.usage.filter((u) => u.organization_id === o.id).map(({ metric, used, period_start }) => ({ metric, used, period_start })),
      };
    },
    suspendOrganization: (c) => Object.assign(org(c.id), { status: 'suspended' }),
    restoreOrganization: (c) => Object.assign(org(c.id), { status: 'active' }),
    updateOrganization: (c) => {
      const o = org(c.id);
      if (c.body.name) o.name = c.body.name;
      if (c.body.countryCode) o.country_code = c.body.countryCode.toUpperCase();
      return { ...o, profile: c.body };
    },
    deleteOrganization: (c) => {
      if (c.body.confirm !== org(c.id).slug) fail(400, 'VALIDATION_ERROR', 'confirm must equal the workspace slug');
      drop(db.orgs, (o) => o.id === c.id);
      drop(db.memberships, (m) => m.organization_id === c.id);
      return done;
    },
    addMember: (c) => {
      const u = user(c.body.userId);
      if (u.status !== 'active') fail(409, 'CONFLICT', 'User is not active');
      if (db.memberships.some((m) => m.organization_id === c.id && m.user_id === u.id)) fail(409, 'CONFLICT', 'User is already a member');
      db.memberships.push({ id: newId(), organization_id: c.id, user_id: u.id, role: c.body.role, status: 'active' });
      return done;
    },
    updateMember: (c) => Object.assign(find(db.memberships, c.sub, 'Membership'), { role: c.body.role }),
    removeMember: (c) => {
      find(db.memberships, c.sub, 'Membership');
      drop(db.memberships, (m) => m.id === c.sub);
      return done;
    },
    transferOwnership: (c) => {
      const list = db.memberships.filter((m) => m.organization_id === c.id);
      const target = list.find((m) => m.user_id === c.body.userId && m.status === 'active') ?? fail(409, 'CONFLICT', 'Target must be an active member');
      list.forEach((m) => m.role === 'owner' && (m.role = 'admin'));
      target.role = 'owner';
      return done;
    },
    invitations: (c) => page(db.invitations, c.q),
    revokeInvitation: (c) => Object.assign(find(db.invitations, c.id, 'Invitation'), { revoked_at: now() }),
    updateSubscription: (c) => {
      const o = org(c.id);
      const patch = { ...c.body };
      delete patch.reason;
      if (patch.planCode || patch.status || patch.currentPeriodEnd) o.provider = 'manual';
      return apply(o, patch, { status: 'subscription_status' });
    },
    extendTrial: (c) => Object.assign(org(c.id), { subscription_status: 'trialing', trial_ends_at: ago(-c.body.days) }),
    createInvoice: (c) => {
      const o = org(c.id);
      const inv = { ...db.invoices[0]!, id: newId(), number: `MDT-${2000 + db.invoices.length}`, kind: 'manual', description: 'Manual invoice', discount_kobo: 0, tax_kobo: 0, coupon_code: null, organization_id: o.id, organization_name: o.name, amount_kobo: c.body.amountKobo, status: c.body.status, provider: 'manual', provider_invoice_id: null, paid_at: c.body.status === 'paid' ? now() : null, created_at: now() };
      db.invoices.unshift(inv);
      if (c.body.activate) Object.assign(o, { subscription_status: 'active', plan_code: c.body.planCode ?? o.plan_code, current_period_end: ago(-30 * c.body.months) });
      return inv;
    },
    grantAddon: (c) => {
      const o = org(c.id);
      const p = db.packs.find((x) => x.code === c.body.code) ?? fail(404, 'NOT_FOUND', 'Add-on pack not found');
      const a = { id: newId(), organization_id: o.id, organization_name: o.name, code: p.code, name: p.name, metric: p.metric, quantity: p.quantity * c.body.units, units: c.body.units, renewal_price_kobo: null, billing_type: p.billing_type, auto_renew: false, status: 'active', starts_at: now(), ends_at: ago(-c.body.days), renewal_attempts: 0, last_renewal_attempt_at: null, complimentary: true };
      db.addons.unshift(a);
      return { id: a.id, starts_at: a.starts_at, ends_at: a.ends_at };
    },
    grantReward: (c) => {
      const o = org(c.id);
      db.rewards.unshift({ id: newId(), organization_id: o.id, organization_name: o.name, referral_id: null, months: c.body.months, status: 'available', applied_at: null, last_error: null, created_at: now() });
      return done;
    },
    quotaOverrides: (c) => db.quotas.filter((q) => q.organization_id === c.id),
    setQuota: (c) => {
      drop(db.quotas, (q) => q.organization_id === c.id && q.metric === c.body.metric);
      db.quotas.push({ organization_id: c.id, metric: c.body.metric, limit_value: c.body.limitValue, updated_at: now() });
      return { organizationId: c.id, metric: c.body.metric, limitValue: c.body.limitValue };
    },
    deleteQuota: (c) => {
      drop(db.quotas, (q) => q.organization_id === c.id && q.metric === c.sub);
      return done;
    },
    setUsage: (c) => {
      drop(db.usage, (u) => u.organization_id === c.id && u.metric === c.body.metric);
      db.usage.push({ organization_id: c.id, metric: c.body.metric, used: c.body.used, period_start: monthStart() });
      return done;
    },
    setOrgXCap: (c) => {
      drop(db.caps, (x) => x.organization_id === c.id);
      db.caps.push({ organization_id: c.id, organization_name: org(c.id).name, monthly_post_cap: c.body.monthlyPostCap, updated_at: now() });
      return done;
    },
    clearOrgXCap: (c) => {
      drop(db.caps, (x) => x.organization_id === c.id);
      return done;
    },
    monitoring: (c) => mon(c.id),
    setSource: (c) => Object.assign(mon(c.id).sources.find((s) => s.connector_code === c.sub) ?? fail(404, 'NOT_FOUND', 'Source not found'), c.body),
    setAlert: (c) => Object.assign(find(mon(c.id).alerts, c.sub, 'Alert'), c.body),
    runCollection: (c) => startRun(c.id),
    requeueAnalysis: (c) => ({ queued: Math.min(c.body.limit, c.body.scope === 'all' ? 240 : 12) }),
    deleteMention: (c) => {
      drop(db.mentions.get(c.id) ?? [], (m) => m.id === c.sub);
      return done;
    },

    searchUsers: (c) => page(db.users.map(userRow), c.q, (u) => `${u.full_name} ${u.email}`, true),
    users: () => db.users.slice(0, 200).map(userRow),
    user: (c) => ({ ...user(c.id), memberships: db.memberships.filter((m) => m.user_id === c.id).map((m) => ({ id: m.id, organization_id: m.organization_id, organization_name: org(m.organization_id).name, role: m.role, status: m.status })), sessions: db.sessions.filter((s) => s.user_id === c.id) }),
    setUserStatus: (c) => {
      if (c.body.status === 'suspended') drop(db.sessions, (s) => s.user_id === c.id);
      return Object.assign(user(c.id), { status: c.body.status });
    },
    updateUser: (c) => Object.assign(user(c.id), { full_name: c.body.fullName }),
    verifyUserEmail: (c) => Object.assign(user(c.id), { email_verified_at: now() }),
    unlockUser: (c) => Object.assign(user(c.id), { failed_login_count: 0, locked_until: null }),
    revokeUserSessions: (c) => {
      drop(db.sessions, (s) => s.user_id === c.id);
      return done;
    },
    resetUser2fa: (c) => Object.assign(user(c.id), { totp_enabled: false }),
    sendUserPasswordReset: (c) => (user(c.id), done),
    deleteUser: (c) => {
      if (c.body.confirm !== user(c.id).email) fail(400, 'VALIDATION_ERROR', 'confirm must equal the user email');
      if (db.memberships.some((m) => m.user_id === c.id && m.role === 'owner')) fail(409, 'CONFLICT', 'Transfer or delete the workspaces this user owns first');
      drop(db.users, (u) => u.id === c.id);
      drop(db.memberships, (m) => m.user_id === c.id);
      return done;
    },

    grants: (c) => db.grants.filter((g) => c.me.role !== 'support' || g.staff_id === c.me.id),
    createGrant: (c) => {
      const g = { id: newId(), organization_id: org(c.body.organizationId).id, staff_id: c.me.id, reason: c.body.reason, expires_at: new Date(Date.now() + 180_000).toISOString(), revoked_at: null, created_at: now() };
      db.grants.unshift(g);
      return g;
    },
    revokeGrant: (c) => Object.assign(find(db.grants, c.id, 'Grant'), { revoked_at: now() }),
    snapshot: (c) => {
      needGrant(c);
      return { organizationId: c.id, mentions: db.mentions.get(c.id) ?? [], runs: db.runs.filter((r) => r.organization_id === c.id).slice(0, 10) };
    },

    billingOverview: (c) => {
      const paying = db.orgs.filter((o) => o.subscription_status === 'active');
      const daily = series(days(c.q)).map(({ i, day }) => ({ day, revenue_kobo: i % 3 === 0 ? 7_500_000 : i % 2 ? 2_500_000 : 0 }));
      const statuses = [...new Set(db.orgs.map((o) => o.subscription_status))];
      return { provider: 'paystack', paystackMode: 'test', currency: 'NGN', mrrKobo: paying.reduce((s, o) => s + plan(o.plan_code).monthly_price_kobo, 0), payingSubscriptions: paying.length, periodDays: days(c.q), revenueKobo: daily.reduce((s, d) => s + d.revenue_kobo, 0), payments: daily.filter((d) => d.revenue_kobo).length, daily, byStatus: statuses.map((status) => ({ status, count: db.orgs.filter((o) => o.subscription_status === status).length })), byPlan: db.plans.map((p) => ({ code: p.code, name: p.name, subscribers: db.orgs.filter((o) => o.plan_code === p.code).length })), providerPlans: db.plans.map((p) => ({ provider: 'paystack', mode: 'test', plan_code: p.code, amount_kobo: p.monthly_price_kobo, provider_plan_code: `PLN_${p.code}`, created_at: ago(30) })) };
    },
    commerceOverview: (c) => ({ days: days(c.q), addons: { active: db.addons.filter((a) => a.status === 'active').length, mrr_kobo: '1500000' }, revenue: [{ kind: 'subscription', invoices: 12, revenue_kobo: '60000000', discount_kobo: '300000', tax_kobo: '4186046' }, { kind: 'addon', invoices: 4, revenue_kobo: '2000000', discount_kobo: '0', tax_kobo: '139534' }], referrals: ['pending', 'rewarded', 'rejected'].map((status) => ({ status, count: db.referrals.filter((r) => r.status === status).length })), rewards: ['available', 'applied'].map((status) => ({ status, months: db.rewards.filter((r) => r.status === status).reduce((s, r) => s + r.months, 0) })) }),
    syncPlans: () => db.plans.map((p) => ({ planCode: p.code, amountKobo: p.monthly_price_kobo, providerPlanCode: `PLN_${p.code}`, mode: 'test' })),
    reconcile: () => ({ expired: 1, linked: 2 }),
    runCommerce: () => ({ receipts: 3, addonsRenewed: 2, addonsFailed: 0, addonsExpired: 1, rewards: 1, notices: 4 }),
    subscriptions: () => db.orgs.map((o) => ({ id: o.id, organization_id: o.id, organization_name: o.name, status: o.subscription_status, trial_ends_at: o.trial_ends_at, current_period_end: o.current_period_end, provider: o.provider, cancel_at_period_end: o.cancel_at_period_end, plan_code: o.plan_code, monthly_price_kobo: plan(o.plan_code).monthly_price_kobo })),
    usage: () => ({ usage: db.usage.slice(0, 80), costs: db.orgs.slice(0, 20).map((o, i) => ({ organization_id: o.id, provider: i % 2 ? 'openai' : 'x', quantity: String(1000 + i * 50), estimated_cost_usd_micros: String(1_200_000 + i * 90_000) })) }),
    invoices: (c) => page(db.invoices, c.q),
    updateInvoice: (c) => {
      const inv = find(db.invoices, c.id, 'Invoice');
      if (inv.provider === 'paystack' && !(inv.status === 'open' && c.body.status === 'void')) fail(409, 'CONFLICT', 'Paystack invoices can only be voided while open');
      return Object.assign(inv, { status: c.body.status, paid_at: c.body.status === 'paid' ? now() : null });
    },
    webhooks: (c) => page(db.webhooks, c.q, (w) => w.event_id),
    plans: () => db.plans,
    updatePlan: (c) => {
      apply(find(db.plans, c.id, 'Plan'), c.body);
      return db.plans.filter((p) => p.is_public);
    },
    packs: () => db.packs,
    createPack: (c) => {
      if (db.packs.some((p) => p.code === c.body.code)) fail(409, 'CONFLICT', 'Code already exists');
      db.packs.push(apply({ id: newId(), duration_days: 30, is_public: true, created_at: now(), updated_at: now(), active_count: 0 }, c.body) as (typeof db.packs)[number]);
      return done;
    },
    updatePack: (c) => apply(find(db.packs, c.id, 'Add-on pack'), c.body),
    addons: (c) => page(db.addons, c.q),
    revokeAddon: (c) => Object.assign(find(db.addons, c.id, 'Add-on'), { status: 'revoked', auto_renew: false }),
    coupons: (c) => page(db.coupons, c.q, (x) => `${x.code} ${x.description ?? ''}`),
    createCoupon: (c) => {
      if (db.coupons.some((x) => x.code.toLowerCase() === c.body.code.toLowerCase())) fail(409, 'CONFLICT', 'Coupon code already exists');
      db.coupons.unshift(apply({ id: newId(), description: null, duration: 'once', applies_to: 'all', plan_codes: [], max_redemptions: null, first_purchase_only: false, expires_at: null, enabled: true, created_by: c.me.id, created_at: now(), updated_at: now(), redemptions: 0, discounted_kobo: 0 }, c.body) as unknown as (typeof db.coupons)[number]);
      return done;
    },
    updateCoupon: (c) => apply(find(db.coupons, c.id, 'Coupon'), c.body),
    disableCoupon: (c) => Object.assign(find(db.coupons, c.id, 'Coupon'), { enabled: false }),
    redemptions: (c) => db.redemptions.filter((r) => r.coupon_id === c.id),
    referrals: (c) => page(db.referrals, c.q),
    rejectReferral: (c) => {
      db.rewards.filter((r) => r.referral_id === c.id && r.status === 'available').forEach((r) => (r.status = 'void'));
      return Object.assign(find(db.referrals, c.id, 'Referral'), { status: 'rejected' });
    },
    rewards: (c) => page(db.rewards, c.q),
    voidReward: (c) => Object.assign(find(db.rewards, c.id, 'Reward'), { status: 'void' }),
    commerceSettings: () => db.commerce,
    updateCommerceSettings: (c) => Object.assign(db.commerce, c.body),

    connectors: () => db.connectors.map((x) => ({ ...x, enabled: !db.settings.disabledConnectors.includes(x.code) })),
    connectorHealth: () => db.connectors.flatMap((x) => (x.health ? [x.health] : [])),
    setConnector: (c) => {
      db.settings.disabledConnectors = db.settings.disabledConnectors.filter((x) => x !== c.id);
      if (!c.body.enabled) db.settings.disabledConnectors.push(c.id);
      return done;
    },
    checkConnector: (c) => {
      const x = db.connectors.find((k) => k.code === c.id)!;
      if (!x.configured) fail(503, 'NOT_CONFIGURED', 'APIFY_TOKEN is not configured');
      x.health = { connector_code: x.code, status: 'connected', message: null, checked_at: now() };
      return { code: x.code, status: 'connected', message: 'Connector is reachable' };
    },
    clearCache: (c) => ({ removed: c.body.connector ? 12 : 84 }),
    feeds: () => db.feeds,
    createFeed: (c) => {
      db.feeds.unshift({ id: newId(), url: c.body.url, title: c.body.title ?? null, enabled: true, last_fetched_at: null, last_error: null, created_at: now() });
      return done;
    },
    updateFeed: (c) => Object.assign(find(db.feeds, c.id, 'Feed'), c.body),
    deleteFeed: (c) => {
      drop(db.feeds, (f) => f.id === c.id);
      return done;
    },
    runs: (c) => page(db.runs, c.q),
    run: (c) => {
      const r = find(db.runs, c.id, 'Run');
      const snapshot = { ...r };
      advance(r);
      return { ...snapshot, logs: [{ id: '1', connector_code: 'rss', level: 'info', message: 'Fetched 12 items', created_at: r.created_at }, ...(r.error_message ? [{ id: '2', connector_code: 'x', level: 'error', message: r.error_message, created_at: r.created_at }] : [])] };
    },
    retryRun: (c) => startRun(find(db.runs, c.id, 'Run').organization_id),
    smartSearches: (c) => page(db.searches, c.q),
    competitors: (c) => page(db.competitors, c.q),
    disableCompetitor: (c) => Object.assign(find(db.competitors, c.id, 'Competitor'), { enabled: false }),
    costs: (c) => ({ periodDays: days(c.q), byProvider: [{ provider: 'openai', estimated_cost_usd_micros: '48250000' }, { provider: 'x', estimated_cost_usd_micros: '22000000' }, { provider: 'serpapi', estimated_cost_usd_micros: '9100000' }], topOrganizations: db.orgs.slice(0, 8).map((o, i) => ({ organization_id: o.id, name: o.name, estimated_cost_usd_micros: String(9_000_000 - i * 800_000) })) }),
    spendLimits: () => ({ x: { defaultOrganizationCap: 10_000, caps: db.caps, usage: [{ organization_id: null, period_start: monthStart(), posts_read: 64_000 }, ...db.orgs.slice(0, 6).map((o, i) => ({ organization_id: o.id, period_start: monthStart(), posts_read: 9000 - i * 1000 }))] }, youtube: { dailySearchLimit: 100, days: range(14).map((i) => ({ day: dayOf(i), search_list_used: 40 + ((i * 13) % 50), units_used: 4000 + i * 200 })) } }),
    setXCap: (c) => Object.assign(db.caps[0]!, { monthly_post_cap: c.body.monthlyPostCap, updated_at: now() }),

    analysis: () => ({ configured: true, enabled: db.settings.analysisEnabled, models: { analysis: 'gpt-sample', briefing: 'gpt-sample-large', search: 'gpt-sample' }, byStatus: [{ status: 'analyzed', count: 170_000 }, { status: 'pending', count: 320 }, { status: 'unanalysed', count: 90 }, { status: 'skipped', count: 13_810 }], recentErrors: [{ error: 'Rate limit reached', count: 14, last_seen: ago(0.2) }, { error: 'Invalid model output', count: 3, last_seen: ago(1) }] }),
    accuracySummary: () => ({ configured: true, model: 'gpt-sample', latest: trend()[0] ?? null, trend: trend(), customerCorrectionsLast30Days: { byField: [{ field: 'sentiment', count: 42 }, { field: 'relevant', count: 18 }], sentimentShifts: [{ previous_value: 'neutral', new_value: 'negative', count: 20 }, { previous_value: 'positive', new_value: 'neutral', count: 12 }] } }),
    samples: (c) => db.samples.filter((s) => !c.q.get('language') || s.language === c.q.get('language')),
    createSample: (c) => {
      db.samples.push(apply({ id: newId(), code: `custom-${newId().slice(0, 8)}`, expected_relevant: true, enabled: true, builtin: false, created_at: now(), updated_at: now() }, c.body) as (typeof db.samples)[number]);
      return done;
    },
    updateSample: (c) => apply(find(db.samples, c.id, 'Sample'), c.body),
    deleteSample: (c) => {
      const s = find(db.samples, c.id, 'Sample');
      if (s.builtin) s.enabled = false;
      else drop(db.samples, (x) => x.id === c.id);
      return done;
    },
    accuracyRuns: () => {
      const list = db.accuracyRuns.map((r) => ({ ...r }));
      db.accuracyRuns.forEach(finishAccuracy);
      return list;
    },
    startAccuracyRun: (c) => {
      if (db.accuracyRuns.some((r) => r.status === 'pending' || r.status === 'running')) fail(409, 'CONFLICT', 'An AI accuracy run is already in progress');
      const languages: string[] = c.body.languages ?? ['en', 'ha', 'pcm', 'yo', 'ig'];
      const count = languages.reduce((n, l) => n + Math.min(c.body.maxPerLanguage, db.samples.filter((s) => s.enabled && s.language === l).length), 0);
      if (!count) fail(400, 'VALIDATION_ERROR', 'No enabled samples for the selected languages');
      db.accuracyRuns.unshift({ id: newId(), status: 'pending', model: 'gpt-sample', languages, max_per_language: c.body.maxPerLanguage, sample_count: count, processed_count: 0, metrics: {}, estimated_cost_usd_micros: 0, error_message: null, created_by: c.me.id, started_at: null, finished_at: null, created_at: now() });
      return done;
    },
    accuracyRun: (c) => {
      const r = find(db.accuracyRuns, c.id, 'Accuracy run');
      const results = db.samples.filter((s) => r.languages.includes(s.language)).slice(0, r.processed_count).map((s, i) => ({ id: `${r.id}-${i}`, run_id: r.id, sample_id: s.id, sample_code: s.code, sample_text: s.text, expected_language: s.language, expected_sentiment: s.expected_sentiment, expected_relevant: s.expected_relevant, predicted_language: s.language, predicted_sentiment: i % 5 === 0 ? 'neutral' : s.expected_sentiment, predicted_relevant: s.expected_relevant, error_message: null, created_at: r.created_at }));
      return { ...r, results };
    },

    announce: (c) => {
      const n = c.body.organizationIds?.length ?? db.orgs.filter((o) => o.status === 'active').length;
      return { organizations: n, emailsQueued: c.body.email ? n : 0 };
    },
    mail: (c) => page(db.mail, c.q, (m) => `${m.to_email} ${m.template}`),
    retryMail: (c) => {
      const m = Object.assign(find(db.mail, c.id, 'Email'), { status: 'sent', last_error: null, attempts: 1, sent_at: now() });
      return { id: m.id, status: m.status, last_error: m.last_error };
    },
    reports: (c) => page(db.reports, c.q),
    createReport: (c) => {
      const o = org(c.body.organizationId);
      const month = c.body.month ?? now().slice(0, 7);
      const r = { id: newId(), organization_id: o.id, organization_name: o.name, trigger: 'platform', period_start: `${month}-01T00:00:00.000Z`, period_end: `${month}-28T00:00:00.000Z`, status: 'completed', attempts: 1, error_message: null, delivered_at: now(), created_at: now(), finished_at: now() };
      db.reports.unshift(r);
      return r;
    },
    scheduleReports: (c) => ({ period: c.body.month ?? ago(31).slice(0, 7), queued: db.settings.autoMonthlyReportsEnabled ? db.orgs.length : 0 }),
    regenerateReport: (c) => Object.assign(find(db.reports, c.id, 'Report'), { status: 'completed', error_message: null, finished_at: now(), delivered_at: now() }),
    exports: (c) => page(db.exports, c.q),
    retryExport: (c) => Object.assign(find(db.exports, c.id, 'Export'), { status: 'pending', error_message: null, finished_at: null }),

    system: () => ({
      environment: 'development',
      uptimeSeconds: 273_600,
      database: { ok: true, latencyMs: 4 },
      integrations: { billing: 'paystack', paystackMode: 'test', openai: true, mail: 'smtp', storage: 'local', newsapi: true, serpapi: true, youtube: true, x: true, apify: false },
      queues: Object.fromEntries(queues.map((q, i) => [q, { waiting: i, active: i % 2, delayed: 1, failed: db.failed[q]?.length ?? 0, completed: 1200 + i * 300, lastRunAt: q === 'automation' ? ago(0.05) : ago(0.002) }])),
      backlog: { failed_mail: db.mail.filter((m) => m.status === 'failed').length, pending_analysis: 320, failed_reports: db.reports.filter((r) => r.status === 'failed').length, failed_exports: db.exports.filter((e) => e.status === 'failed').length, failed_collection_24h: db.runs.filter((r) => r.status === 'failed').length },
    }),
    failedJobs: () => db.failed,
    retryQueue: (c) => {
      const affected = db.failed[c.id]?.length ?? 0;
      db.failed[c.id] = [];
      return { queue: c.id, affected };
    },
    cleanQueue: (c) => {
      const affected = db.failed[c.id]?.length ?? 0;
      db.failed[c.id] = [];
      return { queue: c.id, affected };
    },
    settings: () => db.settings,
    updateSettings: (c) => Object.assign(db.settings, c.body),
    searchAudit: (c) => {
      const [action, actor, from, to] = ['action', 'actorId', 'from', 'to'].map((k) => c.q.get(k));
      return page(db.audit.filter((a) => (!action || a.action.includes(action)) && (!actor || a.actor_id === actor) && (!from || a.created_at >= from) && (!to || a.created_at <= to)), c.q);
    },
    audit: () => db.audit.slice(0, 200),
    loginAttempts: (c) => {
      const status = c.q.get('status');
      const q = new URLSearchParams(c.q);
      q.delete('status');
      return page(db.logins.filter((l) => !status || (status === 'failed' ? !l.succeeded : l.actor_type === status)), q, (l) => l.email);
    },
    staff: () => db.staff.map(publicStaff),
    createStaff: (c) => {
      if (db.staff.some((s) => s.email === c.body.email)) fail(409, 'CONFLICT', 'Email already registered');
      db.staff.push({ id: newId(), email: c.body.email, full_name: c.body.fullName, role: c.body.role, status: 'active', totp_enabled: false, created_at: now(), password: c.body.password });
      return done;
    },
    updateStaff: (c) => Object.assign(member(c.id), c.body),
    updateStaffProfile: (c) => {
      apply(member(c.id), c.body);
      if (c.body.password && c.id === c.me.id) state.session = null;
      return done;
    },
    unlockStaff: (c) => (member(c.id), done),
    revokeStaffSessions: (c) => {
      if (c.id === c.me.id) state.session = null;
      return done;
    },
    resetStaff2fa: (c) => {
      member(c.id).totp_enabled = false;
      if (c.id === c.me.id) state.session = null;
      return done;
    },
    deleteStaff: (c) => {
      drop(db.staff, (s) => s.id === c.id);
      return done;
    },
  };

  const json = async (r: Request) => ((await r.json().catch(() => ({}))) ?? {}) as Any;
  const setupFor = (r: Request) => db.staff.find((s) => r.headers.get('authorization') === `Bearer setup-${s.id}`);

  const routes = (Object.keys(platformEndpoints) as PlatformEndpoint[])
    // Static paths before parameterised ones.
    .sort((a, b) => Number(platformEndpoints[a].path.includes(':')) - Number(platformEndpoints[b].path.includes(':')))
    .map((name) => {
      const spec = platformEndpoints[name];
      const method = spec.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
      return http[method](`${base}${spec.path}`, async ({ request, params }) => {
        track(request);
        const staff = me();
        if (!staff || !request.headers.get('authorization')) return error(401, 'UNAUTHORIZED', 'Authentication required');
        if (request.headers.get('x-organization-id')) return error(400, 'VALIDATION_ERROR', 'Unexpected X-Organization-Id');
        if (!canCall(staff.role, name)) return error(403, 'FORBIDDEN', 'Forbidden');
        const body = spec.method === 'GET' ? {} : await json(request);
        if (spec.body) {
          const parsed = bodies[spec.body as BodyName].safeParse(body);
          if (!parsed.success) return error(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid body');
          state.bodies.push({ name, body });
        }
        const p = params as Record<string, string>;
        const id = p.id ?? p.code ?? p.queue ?? '';
        const sub = p.sub ?? p.metric ?? (p.id ? p.code : undefined) ?? '';
        try {
          return ok(h[name]({ id, sub, body, q: new URL(request.url).searchParams, me: staff }), spec.method === 'POST' ? 201 : 200);
        } catch (err) {
          if (err instanceof Fail) return error(err.status, err.code, err.message);
          throw err;
        }
      });
    });

  return [
    http.get(/^https?:\/\/[^/]+\/ready$/, () => ok({ status: 'ready' })),
    http.get(/^https?:\/\/[^/]+\/health$/, () => ok({ status: 'ok', service: 'mock', process: 'api' })),
    http.get(`${base}/auth/csrf`, () => ok({ csrfToken: 'mock-csrf' })),
    http.post(`${base}/platform/auth/refresh`, ({ request }) => {
      track(request);
      const s = me();
      return s ? ok({ accessToken: token(s.id) }, 201) : error(401, 'UNAUTHORIZED', 'Authentication required');
    }),
    http.post(`${base}/platform/auth/login`, async ({ request }) => {
      track(request);
      const b = await json(request);
      const s = db.staff.find((x) => x.email === b.email);
      if (!s || s.password !== b.password) return error(401, 'UNAUTHORIZED', 'Invalid email or password');
      if (s.status !== 'active') return error(403, 'FORBIDDEN', 'Account is suspended');
      if (!s.totp_enabled) return ok({ totpSetupRequired: true, setupToken: `setup-${s.id}` }, 201);
      if (!b.totpCode) return error(401, 'UNAUTHORIZED', 'Two-factor code required');
      if (b.totpCode !== MOCK_CODE) return error(401, 'UNAUTHORIZED', 'Invalid two-factor code');
      state.session = s.id;
      return ok({ accessToken: token(s.id), staff: staffView(s) }, 201);
    }),
    http.post(`${base}/platform/auth/totp/setup`, ({ request }) => {
      track(request);
      const s = setupFor(request);
      if (!s) return error(401, 'UNAUTHORIZED', 'Authentication required');
      const secret = 'JBSWY3DPEHPK3PXP';
      return ok({ secret, otpauthUrl: `otpauth://totp/MyDigitalToma:${s.email}?secret=${secret}&issuer=MyDigitalToma` }, 201);
    }),
    http.post(`${base}/platform/auth/totp/confirm`, async ({ request }) => {
      track(request);
      const s = setupFor(request);
      if (!s) return error(401, 'UNAUTHORIZED', 'Authentication required');
      if ((await json(request)).code !== MOCK_CODE) return error(401, 'UNAUTHORIZED', 'Invalid two-factor code');
      s.totp_enabled = true;
      return ok({ message: 'Two-factor authentication enabled' }, 201);
    }),
    http.post(`${base}/platform/auth/logout`, ({ request }) => {
      track(request);
      state.session = null;
      return ok({ message: 'Signed out' }, 201);
    }),
    http.get(`${base}/platform/invoices/:id/pdf`, ({ request }) => {
      track(request);
      return new HttpResponse('%PDF-1.4 sample', { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="invoice.pdf"' } });
    }),
    ...routes,
  ];
}
