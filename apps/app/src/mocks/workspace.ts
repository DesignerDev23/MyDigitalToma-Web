import type { Addon, AddonPack, AuditEntry, BillingProfile, Invitation, Invoice, Membership, Referrals, Report, Session, User } from '@mdt/api';
import { http, HttpResponse } from 'msw';
import { mockPlans, type Monitoring } from './monitoring';

const base = '*/api/v1';
const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const now = () => new Date().toISOString();
const uid = (group: number, n: number) => `${String(group).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const fresh = () => crypto.randomUUID();
export const MOCK_SESSION = uid(90, 1);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Body = Record<string, any>;
type Method = 'get' | 'post' | 'patch' | 'delete';
const fail = (status: number, code: string, message: string) => HttpResponse.json({ error: { code, message } }, { status });
const missing = () => fail(404, 'NOT_FOUND', 'Not found');
const reply = (method: Method, result: unknown) => (result instanceof Response ? result : HttpResponse.json(result as never, { status: method === 'post' ? 201 : 200 }));
const read = async (request: Request, method: Method) => (method === 'get' || method === 'delete' ? {} : (((await request.json().catch(() => ({}))) ?? {}) as Body));

function pdf(title: string, filename: string) {
  const text = `BT /F1 18 Tf 72 720 Td (${title.replace(/[()\\]/g, '')}) Tj ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${text.length} >>\nstream\n${text}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => {
    const offset = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return offset;
  });
  const xref = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new HttpResponse(out, { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${filename}"` } });
}

function report(month: string, trigger: Report['trigger'] = 'manual', status: Report['status'] = 'completed'): Report {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const day = (d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString();
  return { id: fresh(), kind: 'monthly', trigger, period_start: day(1), period_end: new Date(Date.UTC(y, m, 0)).toISOString(), status, error_message: status === 'failed' ? 'Renderer timed out' : null, delivered_at: trigger === 'schedule' ? now() : null, created_at: now(), finished_at: now() };
}
const monthsAgo = (n: number) => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
};

const packs: AddonPack[] = [
  { id: uid(91, 1), code: 'mentions-500', name: 'Extra mentions', description: 'Room for a busy news cycle.', metric: 'monthly_mentions', quantity: 500, price_kobo: 800_000, currency: 'NGN', billing_type: 'one_time', duration_days: 30 },
  { id: uid(91, 2), code: 'seat', name: 'Extra seat', description: 'Bring one more teammate.', metric: 'seats', quantity: 1, price_kobo: 500_000, currency: 'NGN', billing_type: 'monthly', duration_days: null },
  { id: uid(91, 3), code: 'smart-10', name: 'Smart searches', description: 'Ten more social searches.', metric: 'smart_searches', quantity: 10, price_kobo: 600_000, currency: 'NGN', billing_type: 'one_time', duration_days: 30 },
  { id: uid(91, 4), code: 'competitor', name: 'Extra competitor', description: 'Follow one more rival brand.', metric: 'competitors', quantity: 1, price_kobo: 700_000, currency: 'NGN', billing_type: 'monthly', duration_days: null },
];

function invoice(n: number, over: Partial<Invoice>): Invoice {
  return { id: uid(92, n), number: null, kind: 'subscription', description: 'Growth plan', amount_kobo: 4_500_000, subtotal_kobo: 4_500_000, discount_kobo: 0, tax_kobo: 313_953, coupon_code: null, payment_method: null, currency: 'NGN', status: 'open', provider: 'paystack', provider_invoice_id: `mdt-mock-${n}`, period_start: at(-5), period_end: at(25), paid_at: null, created_at: at(-n), pdf_url: null, ...over };
}

function createWorkspace(db: Monitoring, user: User) {
  const empty = !db.org.onboarding_completed_at;
  const colleague = uid(80, 20);
  const member = (n: number, user_id: string, full_name: string, email: string, role: Membership['role']): Membership => ({ id: uid(80, n), role, status: 'active', created_at: at(-30 + n), user_id, email, full_name });
  const entry = (n: number, action: string, actor_type: AuditEntry['actor_type'] = 'customer', actor_id: string | null = user.id): AuditEntry => ({ id: uid(81, n), actor_type, actor_id, action, resource_type: action.split('.')[0] ?? null, resource_id: null, created_at: at(-n * 0.4) });
  return {
    members: [member(1, user.id, user.fullName, user.email, 'owner'), ...(empty ? [] : [member(2, colleague, 'Tunde Bello', 'tunde@example.com', 'analyst'), member(3, uid(80, 30), 'Amina Yusuf', 'amina@example.com', 'viewer')])],
    invitations: (empty ? [] : [{ id: uid(82, 1), email: 'chidi@example.com', role: 'admin', expires_at: at(5), accepted_at: null, revoked_at: null, created_at: at(-2) }]) as Invitation[],
    audit: empty ? [] : [entry(1, 'keyword.create', 'customer', colleague), entry(2, 'organization.update'), entry(3, 'report.create', 'system', null), entry(4, 'invitation.create'), entry(5, 'billing.addon_grant', 'platform', uid(80, 99)), entry(6, 'auth.login')],
    reports: empty ? [] : [{ ...report(monthsAgo(1), 'schedule'), id: uid(83, 1), created_at: at(-2), finished_at: at(-2), delivered_at: at(-2) }, { ...report(monthsAgo(2)), id: uid(83, 2), created_at: at(-30) }, { ...report(monthsAgo(3), 'manual', 'failed'), id: uid(83, 3), created_at: at(-60) }],
    planCode: 'growth',
    cancelAtEnd: false,
    addons: (empty ? [] : [{ id: uid(93, 1), organization_id: db.org.id, code: 'seat', name: 'Extra seat', metric: 'seats', quantity: 1, units: 1, renewal_price_kobo: 500_000, billing_type: 'monthly', auto_renew: true, status: 'active', starts_at: at(-10), ends_at: at(20), renewal_attempts: 0, complimentary: false }]) as Addon[],
    invoices: empty ? [] : [invoice(1, { number: 'MDT-000124', status: 'paid', paid_at: at(-1), payment_method: 'Visa ending 4081' }), invoice(2, { status: 'open', kind: 'addon', description: 'Extra mentions', amount_kobo: 800_000, subtotal_kobo: 800_000, tax_kobo: 55_814, provider_invoice_id: 'mdt-addon-mock' }), invoice(3, { status: 'void' })],
    profile: { billing_name: null, billing_address: null, billing_tax_id: null, usage_emails: true } as BillingProfile,
    referrals: { enabled: true, code: 'KOLA2026', link: 'http://localhost:5173/signup?ref=KOLA2026', referrerRewardMonths: 1, referredRewardMonths: 1, referredBy: null, referrals: empty ? [] : [{ id: uid(94, 1), organization_name: 'Sabo Textiles', status: 'rewarded', rewarded_at: at(-3), created_at: at(-12) }, { id: uid(94, 2), organization_name: 'Ife Logistics', status: 'pending', rewarded_at: null, created_at: at(-2) }], rewards: empty ? [] : [{ id: uid(95, 1), months: 1, status: 'available', applied_at: null, created_at: at(-3) }] } as Referrals,
    pending: new Map<string, () => void>(),
  };
}
type Workspace = ReturnType<typeof createWorkspace>;

interface Host {
  subscription: string;
  delay: number;
  signedIn: boolean;
  workspaces: Array<{ id: string; name: string }>;
  persist: (on: boolean) => void;
}

export function workspaceHandlers(host: Host, resolve: (request: Request) => Monitoring | Response, track: (request: Request) => void, user: User, password: string, expiredOrg: string) {
  const stores = new WeakMap<Monitoring, Workspace>();
  const storeFor = (db: Monitoring) => {
    let w = stores.get(db);
    if (!w) stores.set(db, (w = createWorkspace(db, user)));
    return w;
  };
  const wait = () => (host.delay ? new Promise((r) => setTimeout(r, host.delay)) : undefined);
  const on = (method: Method, path: string, handler: (ctx: { w: Workspace; db: Monitoring; id: string; body: Body }) => unknown | Promise<unknown>) =>
    http[method](`${base}${path}`, async ({ request, params }) => {
      const db = resolve(request);
      if (db instanceof Response) return db;
      return reply(method, await handler({ w: storeFor(db), db, id: String(params.id ?? params.reference ?? ''), body: await read(request, method) }));
    });
  const account = (method: Method, path: string, handler: (body: Body, id: string) => unknown) =>
    http[method](`${base}${path}`, async ({ request, params }) => {
      track(request);
      if (!host.signedIn || !request.headers.get('authorization')) return fail(401, 'UNAUTHORIZED', 'Authentication required');
      return reply(method, handler(await read(request, method), String(params.id ?? '')));
    });

  const session = (n: number, user_agent: string, ip: string): Session => ({ id: uid(90, n), user_agent, ip, created_at: at(-n), last_used_at: at(-n / 10), expires_at: at(20), revoked_at: null });
  const sessions = [
    session(1, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', '102.89.0.12'),
    session(2, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', '105.112.4.8'),
  ];
  const signOut = () => {
    host.signedIn = false;
    host.persist(false);
  };

  const statusOf = (db: Monitoring) => (db.org.id === expiredOrg ? 'expired' : host.subscription);
  const quote = (code: string, subtotal: number) => {
    const percent = ({ SAVE20: 20, FREE100: 100 } as Record<string, number>)[code.toUpperCase()];
    if (!percent) return null;
    const discountKobo = Math.round((subtotal * percent) / 100);
    const totalKobo = subtotal - discountKobo;
    return { code: code.toUpperCase(), description: `${percent}% off your first payment`, discountType: 'percent', discountValue: percent, duration: 'once', subtotalKobo: subtotal, discountKobo, totalKobo, renewalKobo: totalKobo ? subtotal : null };
  };
  const checkout = (w: Workspace, subtotal: number, coupon: string | undefined, apply: (free: boolean) => void, extra: { planCode?: string; invoiceId?: string }) => {
    const q = coupon ? quote(coupon, subtotal) : null;
    if (coupon && !q) return fail(400, 'VALIDATION_ERROR', 'Invalid coupon code');
    const amountKobo = q?.totalKobo ?? subtotal;
    const reference = `${extra.invoiceId ? 'mdt-addon-' : 'mdt-'}${fresh()}`;
    const shared = { sessionId: reference, reference, amountKobo, discountKobo: q?.discountKobo ?? 0, invoiceId: extra.invoiceId };
    if (amountKobo === 0) {
      apply(true);
      return { ...shared, provider: 'credit', checkoutUrl: null, accessCode: null, activated: true };
    }
    w.pending.set(reference, () => apply(false));
    return { ...shared, provider: 'stub', checkoutUrl: `http://localhost/billing/stub/checkout?session=${reference}${extra.planCode ? `&plan=${extra.planCode}` : ''}`, accessCode: null };
  };
  const planCheckout = ({ w, body }: { w: Workspace; body: Body }) => {
    const plan = mockPlans.find((p) => p.code === body.planCode);
    if (!plan) return missing();
    return checkout(w, plan.monthly_price_kobo, body.couponCode, (free) => {
      w.planCode = plan.code;
      w.cancelAtEnd = free;
      host.subscription = 'active';
    }, { planCode: plan.code });
  };
  const settings = (db: Monitoring) => ({ autoMonthlyReports: db.org.auto_monthly_reports, platformEnabled: true, schedule: 'monthly, after the end of each calendar month (Africa/Lagos)' });

  return [
    account('post', '/auth/change-password', (b) => (b.currentPassword === password ? { message: 'Password changed' } : fail(400, 'VALIDATION_ERROR', 'Current password is incorrect'))),
    account('get', '/auth/sessions', () => sessions),
    account('delete', '/auth/sessions', () => {
      signOut();
      return { message: 'Signed out everywhere' };
    }),
    account('delete', '/auth/sessions/:id', (_, id) => {
      const s = sessions.find((x) => x.id === id);
      if (!s) return missing();
      s.revoked_at = now();
      if (id === MOCK_SESSION) signOut();
      return { message: 'Session revoked' };
    }),
    account('post', '/auth/totp/setup', () => ({ secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: `otpauth://totp/MyDigitalToma:${user.email}?secret=JBSWY3DPEHPK3PXP&issuer=MyDigitalToma` })),
    account('post', '/auth/totp/confirm', (b) => {
      if (b.code !== '123456') return fail(400, 'VALIDATION_ERROR', 'Invalid two-factor code');
      user.totpEnabled = true;
      return { message: 'Two-factor enabled' };
    }),
    account('post', '/auth/totp/disable', (b) => {
      if (b.password !== password || b.code !== '123456') return fail(400, 'VALIDATION_ERROR', 'Invalid password or code');
      user.totpEnabled = false;
      return { message: 'Two-factor disabled' };
    }),
    account('post', '/privacy/export', () => ({ exportedAt: now(), user, organizations: host.workspaces })),
    account('post', '/privacy/delete-account', (b) => {
      if (b.password !== password || b.confirm !== 'DELETE') return fail(400, 'VALIDATION_ERROR', 'Incorrect password');
      signOut();
      return { message: 'Account deleted' };
    }),

    on('get', '/memberships', ({ w }) => w.members),
    on('patch', '/memberships/:id', ({ w, id, body }) => {
      const m = w.members.find((x) => x.id === id);
      if (!m) return missing();
      if (m.role === 'owner') return fail(403, 'FORBIDDEN', 'The owner cannot be changed');
      m.role = body.role;
      return { message: 'Role updated' };
    }),
    on('delete', '/memberships/:id', ({ w, id }) => {
      const i = w.members.findIndex((x) => x.id === id);
      if (i < 0) return missing();
      w.members.splice(i, 1);
      return { message: 'Member removed' };
    }),
    on('get', '/invitations', ({ w }) => w.invitations),
    on('post', '/invitations', ({ w, body }) => {
      w.invitations.unshift({ id: fresh(), email: body.email, role: body.role, expires_at: at(7), accepted_at: null, revoked_at: null, created_at: now() });
      return { message: 'Invitation sent' };
    }),
    on('delete', '/invitations/:id', ({ w, id }) => {
      const i = w.invitations.find((x) => x.id === id);
      if (!i) return missing();
      i.revoked_at = now();
      return { message: 'Invitation revoked' };
    }),
    on('get', '/audit', ({ w }) => w.audit),

    on('get', '/reports', ({ w }) => w.reports),
    on('get', '/reports/settings', ({ db }) => settings(db)),
    on('patch', '/reports/settings', ({ db, body }) => {
      db.org.auto_monthly_reports = !!body.autoMonthlyReports;
      return settings(db);
    }),
    on('post', '/reports', async ({ w, body }) => {
      await wait();
      const r = report(body.month ?? monthsAgo(0));
      w.reports.unshift(r);
      return r;
    }),
    on('get', '/reports/:id', ({ w, id }) => w.reports.find((r) => r.id === id) ?? missing()),
    on('get', '/reports/:id/file', ({ w, id }) => {
      const r = w.reports.find((x) => x.id === id);
      return r ? pdf(`Sample report for ${r.period_start.slice(0, 7)}`, `report-${r.period_start.slice(0, 7)}.pdf`) : missing();
    }),

    on('get', '/subscription', ({ w, db }) => {
      const plan = mockPlans.find((p) => p.code === w.planCode)!;
      return { id: db.org.id, status: statusOf(db), trial_ends_at: at(9), current_period_start: at(-5), current_period_end: at(25), cancel_at_period_end: w.cancelAtEnd, provider: 'paystack', plan_code: plan.code, plan_name: plan.name, monthly_price_kobo: plan.monthly_price_kobo, recurring_amount_kobo: plan.monthly_price_kobo, currency: 'NGN' };
    }),
    on('get', '/usage', ({ w, db }) => {
      const addons: Record<string, number> = {};
      for (const a of w.addons) if (a.status === 'active') addons[a.metric] = (addons[a.metric] ?? 0) + a.quantity;
      const limits = { monthly_mentions: 1000, search_words: 10, seats: 5, smart_searches: 20, ai_briefings: 5, exports: 10, competitors: 3 };
      for (const k of Object.keys(limits) as Array<keyof typeof limits>) limits[k] += addons[k] ?? 0;
      return { periodStart: `${now().slice(0, 7)}-01`, limits: { ...limits, addons, allowed_sources: ['newsapi', 'google_news', 'rss', 'x', 'facebook', 'youtube', 'smart_search'], check_frequency_minutes: 60, history_retention_days: 90 }, used: db.used, costs: [] };
    }),
    on('get', '/billing/config', () => ({ provider: 'paystack', configured: true, mode: 'test', publicKey: null, currency: 'NGN' })),
    on('post', '/billing/checkout', planCheckout),
    on('post', '/billing/change-plan', planCheckout),
    on('post', '/billing/verify/:reference', ({ w, id }) => {
      if (id.startsWith('failed')) return { reference: id, status: 'failed', activated: false };
      w.pending.get(id)?.();
      w.pending.delete(id);
      const open = w.invoices.find((i) => i.provider_invoice_id === id && i.status === 'open');
      if (open) Object.assign(open, { status: 'paid', paid_at: now(), number: 'MDT-000125' });
      return { reference: id, status: 'success', activated: true };
    }),
    on('post', '/billing/cancel', ({ w }) => {
      w.cancelAtEnd = true;
      if (host.subscription === 'trialing') host.subscription = 'canceled';
      return { message: 'Subscription will end at the close of the current period' };
    }),
    on('get', '/billing/manage-link', () => fail(404, 'NOT_FOUND', 'No Paystack subscription is linked to this workspace')),
    on('post', '/billing/coupons/validate', ({ body }) => {
      const subtotal = body.planCode ? mockPlans.find((p) => p.code === body.planCode)?.monthly_price_kobo : (packs.find((p) => p.code === body.addonCode)?.price_kobo ?? 0) * (body.units ?? 1);
      return quote(body.code, subtotal ?? 0) ?? fail(400, 'VALIDATION_ERROR', 'Invalid coupon code');
    }),
    on('get', '/billing/addons/packs', () => packs),
    on('get', '/billing/addons', ({ w }) => w.addons),
    on('post', '/billing/addons', ({ w, db, body }) => {
      const pack = packs.find((p) => p.code === body.code);
      if (!pack) return missing();
      const units = body.units ?? 1;
      const price = pack.price_kobo * units;
      return checkout(w, price, body.couponCode, (free) => {
        w.addons.unshift({ id: fresh(), organization_id: db.org.id, code: pack.code, name: pack.name, metric: pack.metric, quantity: pack.quantity * units, units, renewal_price_kobo: free ? 0 : price, billing_type: pack.billing_type, auto_renew: pack.billing_type === 'monthly' && !free, status: 'active', starts_at: now(), ends_at: at(pack.duration_days ?? 30), renewal_attempts: 0, complimentary: false });
      }, { invoiceId: fresh() });
    }),
    on('post', '/billing/addons/:id/cancel', ({ w, id }) => {
      const a = w.addons.find((x) => x.id === id);
      if (!a) return missing();
      a.auto_renew = false;
      return { message: 'This add-on will not renew', endsAt: a.ends_at };
    }),
    on('get', '/billing/referrals', ({ w }) => w.referrals),
    on('post', '/billing/referrals/apply', ({ w, body }) => {
      if (body.code === 'BADCODE') return fail(400, 'VALIDATION_ERROR', 'Invalid referral code');
      w.referrals.referredBy = { status: 'pending' };
      return { message: 'Referral code applied. Rewards are granted after your first payment.' };
    }),
    on('get', '/billing/profile', ({ w }) => w.profile),
    on('patch', '/billing/profile', ({ w, body }) => {
      if (body.billingName !== undefined) w.profile.billing_name = body.billingName;
      if (body.billingAddress !== undefined) w.profile.billing_address = body.billingAddress;
      if (body.billingTaxId !== undefined) w.profile.billing_tax_id = body.billingTaxId;
      if (body.usageEmails !== undefined) w.profile.usage_emails = body.usageEmails;
      return w.profile;
    }),
    on('get', '/billing/invoices', ({ w }) => w.invoices),
    on('get', '/billing/invoices/:id', ({ w, db, id }) => {
      const i = w.invoices.find((x) => x.id === id);
      if (!i) return missing();
      return { id, kind: i.kind, number: i.number, status: i.status, issuedAt: i.paid_at ?? i.created_at, seller: { name: 'MyDigitalToma', address: 'Lagos, Nigeria', email: 'support@mydigitaltoma.com', phone: '', registration: '', taxId: '' }, buyer: { name: w.profile.billing_name ?? db.org.name, email: user.email, address: w.profile.billing_address ?? '', taxId: w.profile.billing_tax_id ?? '' }, lines: [{ description: i.description ?? 'Payment', amountKobo: i.subtotal_kobo ?? i.amount_kobo }], periodStart: i.period_start, periodEnd: i.period_end, subtotalKobo: i.subtotal_kobo ?? i.amount_kobo, discountKobo: i.discount_kobo, couponCode: i.coupon_code, taxKobo: i.tax_kobo, taxRateBps: 750, totalKobo: i.amount_kobo, currency: 'NGN', paymentReference: i.provider_invoice_id, paymentMethod: i.payment_method };
    }),
    on('get', '/billing/invoices/:id/pdf', ({ w, id }) => {
      const i = w.invoices.find((x) => x.id === id);
      return i ? pdf(`Sample invoice ${i.number ?? ''}`, `${i.number ?? 'invoice'}.pdf`) : missing();
    }),
    on('post', '/billing/invoices/:id/email', () => ({ message: 'Invoice emailed' })),
  ];
}
