import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiClient } from '../client';
import { bodies, createPlatformApi, platformBody, platformEndpoints, platformPath, platformSchemas } from './index';

const ID = '11111111-1111-4111-8111-111111111111';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function server(routes: Record<string, () => Response> = {}) {
  const calls: Array<{ path: string; search: string; method: string; headers: Headers; body: unknown }> = [];
  const fetchImpl: typeof fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    calls.push({ path: url.pathname, search: url.search, method: init.method ?? 'GET', headers: new Headers(init.headers), body: init.body ? JSON.parse(String(init.body)) : undefined });
    const route = routes[url.pathname];
    if (route) return route();
    if (url.pathname === '/auth/csrf') return json({ csrfToken: 'c' });
    if (url.pathname.endsWith('/refresh')) return json({ accessToken: 'fresh' });
    return json({ message: 'ok' });
  };
  return { calls, fetchImpl };
}

afterEach(() => vi.unstubAllGlobals());

describe('customer client defaults', () => {
  it('keeps the customer refresh and logout paths and sends no session body', async () => {
    const s = server();
    const client = new ApiClient({ baseUrl: 'https://api.test', fetch: s.fetchImpl });
    await client.restore();
    await client.logout();
    expect(s.calls.map((c) => c.path)).toEqual(['/auth/csrf', '/auth/refresh', '/auth/logout']);
    expect(s.calls.every((c) => c.body === undefined)).toBe(true);
    client.destroy();
  });

  it('still scopes requests and downloads to the workspace', async () => {
    const s = server();
    const client = new ApiClient({ baseUrl: 'https://api.test', fetch: s.fetchImpl });
    client.signIn('t');
    await expect(client.request({ path: '/x', schema: z.unknown() })).rejects.toThrow('No workspace is selected');
    client.setOrganization(ID);
    await client.request({ path: '/x', schema: z.unknown() });
    await client.download('/y', 'y');
    expect(s.calls.map((c) => c.headers.get('x-organization-id'))).toEqual([ID, ID]);
    client.destroy();
  });

  it('uses separate lock, channel and marker names for admin', async () => {
    const locks: string[] = [];
    const channels: string[] = [];
    const keys: string[] = [];
    vi.stubGlobal('navigator', { locks: { request: (name: string, fn: () => unknown) => (locks.push(name), fn()) } });
    vi.stubGlobal('BroadcastChannel', class { constructor(name: string) { channels.push(name); } addEventListener() {} removeEventListener() {} postMessage() {} close() {} });
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: (key: string) => keys.push(key) });
    const customer = new ApiClient({ baseUrl: 'https://api.test', fetch: server().fetchImpl });
    const admin = createPlatformApi({ baseUrl: 'https://api.test', fetch: server().fetchImpl });
    await customer.restore();
    await admin.client.restore();
    expect(locks).toEqual(['mdt-session', 'mdt-admin-session']);
    expect(channels).toEqual(['mdt-session', 'mdt-admin-session']);
    expect(keys).toEqual(['mdt-session-generation', 'mdt-admin-session-generation']);
  });
});

describe('platform client', () => {
  it('refreshes and logs out on platform paths without a workspace header', async () => {
    const s = server();
    const api = createPlatformApi({ baseUrl: 'https://api.test', fetch: s.fetchImpl });
    await api.client.restore();
    api.client.setOrganization(ID);
    await api.call('unlockUser', { id: ID });
    await api.invoicePdf(ID);
    await api.logout();
    expect(s.calls.map((c) => c.path)).toEqual(['/auth/csrf', '/platform/auth/refresh', `/platform/users/${ID}/unlock`, `/platform/invoices/${ID}/pdf`, '/platform/auth/logout']);
    expect(s.calls[1]!.body).toEqual({});
    expect(s.calls[2]!.body).toEqual({});
    expect(s.calls.some((c) => c.headers.has('x-organization-id'))).toBe(false);
    api.client.destroy();
  });

  it('never stores the two-factor setup token as the session', async () => {
    const s = server({
      '/platform/auth/login': () => json({ totpSetupRequired: true, setupToken: 'setup' }),
      '/platform/auth/totp/setup': () => json({ secret: 'ABC', otpauthUrl: 'otpauth://totp/x' }),
    });
    const api = createPlatformApi({ baseUrl: 'https://api.test', fetch: s.fetchImpl });
    const result = await api.login({ email: 'a@b.co', password: 'pw' });
    expect(result).toEqual({ kind: 'setup', setupToken: 'setup' });
    await api.setupTotp('setup');
    await api.confirmTotp('setup', '123456');
    expect(api.client.hasSession).toBe(false);
    expect(s.calls.slice(1).map((c) => c.headers.get('authorization'))).toEqual(['Bearer setup', 'Bearer setup']);
    api.client.destroy();
  });

  it('does not refresh when the current password is wrong', async () => {
    const s = server({ '/platform/me/password': () => json({ error: { code: 'UNAUTHORIZED', message: 'Current password is incorrect' } }, 401) });
    const api = createPlatformApi({ baseUrl: 'https://api.test', fetch: s.fetchImpl });
    api.client.signIn('t');
    await expect(api.call('changePassword', { body: { currentPassword: 'Password12345', newPassword: 'Password123456' } })).rejects.toThrow('Current password is incorrect');
    expect(s.calls).toHaveLength(1);
    api.client.destroy();
  });

  it('sends only the filters an endpoint accepts', async () => {
    const s = server({ '/platform/invitations': () => json([]) });
    const api = createPlatformApi({ baseUrl: 'https://api.test', fetch: s.fetchImpl });
    api.client.signIn('t');
    await api.call('invitations', { query: { limit: 51, offset: 0, organizationId: ID, status: 'x' } as never });
    expect(s.calls[0]!.search).toBe(`?limit=51&offset=0&organizationId=${ID}`);
    api.client.destroy();
  });

  it('validates path segments', () => {
    expect(platformPath('/platform/organizations/:id/sources/:code', ID, 'x')).toBe(`/platform/organizations/${ID}/sources/x`);
    expect(() => platformPath('/platform/jobs/:queue/retry', 'nope')).toThrow();
    expect(() => platformPath('/platform/users/:id', '../staff')).toThrow();
    expect(Object.values(platformEndpoints).every((e) => e.path.startsWith('/platform/'))).toBe(true);
  });
});

describe('strict request bodies', () => {
  it('rejects unknown keys', () => {
    expect(() => platformBody('orgUpdate', { name: 'Acme', slug: 'acme' } as never)).toThrow();
    expect(bodies.subscription.safeParse({ reason: 'Fix', provider: 'manual' }).success).toBe(false);
    expect(bodies.couponUpdate.safeParse({ code: 'NEW' }).success).toBe(false);
    expect(bodies.packUpdate.safeParse({ code: 'new' }).success).toBe(false);
  });

  it('keeps cleared commerce text and drops undefined keys', () => {
    expect(platformBody('commerceSettings', { companyEmail: '', taxId: '', trialDays: null, vatRateBps: undefined })).toEqual({ companyEmail: '', taxId: '', trialDays: null });
  });

  it('enforces cross-field rules', () => {
    expect(bodies.manualInvoice.safeParse({ amountKobo: 100, status: 'open', months: 1, activate: true }).success).toBe(false);
    expect(bodies.couponCreate.safeParse({ code: 'SAVE', discountType: 'percent', discountValue: 120 }).success).toBe(false);
    expect(bodies.subscription.safeParse({ reason: 'Fix', currentPeriodEnd: '2026-01-01' }).success).toBe(false);
    expect(bodies.report.safeParse({ organizationId: ID, month: '2026-13' }).success).toBe(false);
  });
});

describe('response coercion', () => {
  it('turns numeric strings into numbers and parses JSON columns', () => {
    const overview = platformSchemas.commerceOverview.parse({ days: 30, addons: { active: 1, mrr_kobo: '500' }, revenue: [{ kind: 'addon', invoices: 1, revenue_kobo: '1000', discount_kobo: '10', tax_kobo: '5' }], referrals: [], rewards: [] });
    expect(overview.addons.mrr_kobo).toBe(500);
    expect(overview.revenue[0]!.tax_kobo).toBe(5);
    const usage = platformSchemas.usage.parse({ usage: [], costs: [{ organization_id: ID, provider: 'x', quantity: '2.5', estimated_cost_usd_micros: '100' }] });
    expect(usage.costs[0]!.quantity).toBe(2.5);
    const hook = platformSchemas.webhook.parse({ id: ID, provider: 'paystack', event_id: 'e', payload: '{"a":1}', processed_at: null, created_at: 'now' });
    expect(hook.payload).toEqual({ a: 1 });
    const row = platformSchemas.audit.parse({ id: ID, actor_type: 'user', action: 'a', created_at: 'now' });
    expect(row.metadata).toBeNull();
  });
});
