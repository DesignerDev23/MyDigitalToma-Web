import type { Role } from '@mdt/api';
import { http, HttpResponse } from 'msw';
import { createMonitoring, monitoringHandlers, type Monitoring } from './monitoring';
import { MOCK_SESSION, workspaceHandlers } from './workspace';

/**
 * Development and test stand-in for the backend. Never bundled in production.
 * Any email signs in with the password below; an address starting "totp" asks for 123456.
 */
export const MOCK_PASSWORD = 'Password12345';
export const MOCK_TOKEN = 'mock-one-time-token-123456';
export const ORG_A = '11111111-1111-4111-8111-111111111111';
export const ORG_B = '22222222-2222-4222-8222-222222222222';

const base = '*/api/v1';
const user = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'ada@example.com', fullName: 'Ada Okafor', emailVerified: true, totpEnabled: false };

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

export function createMockState(options: { signedIn?: boolean; role?: Role; persisted?: boolean } = {}) {
  // Shared across tabs, like the real refresh cookie.
  const store = options.persisted ? window.localStorage : null;
  let signedIn = options.signedIn ?? false;
  return {
    get signedIn() {
      return store ? store.getItem('mock-session') === '1' : signedIn;
    },
    set signedIn(on: boolean) {
      signedIn = on;
      store?.setItem('mock-session', on ? '1' : '0');
    },
    role: options.role ?? 'owner',
    workspaces: [
      { id: ORG_A, name: 'Kola Foods', slug: 'kola-foods', status: 'active', country_code: 'NG', role: options.role ?? 'owner' },
      { id: ORG_B, name: 'Kola Retail', slug: 'kola-retail', status: 'active', country_code: 'NG', role: 'viewer' as Role },
    ],
    notifications: [
      { id: '33333333-3333-4333-8333-333333333333', type: 'alert', title: 'Negative mentions are rising', body: 'Seven negative mentions in the last 24 hours.', metadata: { alertId: ORG_A }, read_at: null as string | null, created_at: inDays(-0.1) },
      { id: '44444444-4444-4444-8444-444444444444', type: 'quota_80', title: '80% of your mentions used', body: 'You have used 800 of 1,000 mentions this month.', metadata: { metric: 'monthly_mentions' }, read_at: null as string | null, created_at: inDays(-1) },
    ],
    calls: [] as string[],
    persist: (on: boolean) => store?.setItem('mock-session', on ? '1' : '0'),
    subscription: 'trialing',
    delay: options.persisted ? 1200 : 0,
    user: { ...user },
    monitoring: new Map<string, Monitoring>([[ORG_A, createMonitoring(ORG_A, 'Kola Foods')], [ORG_B, createMonitoring(ORG_B, 'Kola Retail')]]),
  };
}
export type MockState = ReturnType<typeof createMockState>;

const fail = (status: number, code: string, message: string) => HttpResponse.json({ error: { code, message } }, { status });
const token = () => `h.${btoa(JSON.stringify({ sub: user.id, sid: MOCK_SESSION, exp: Math.floor(Date.now() / 1000) + 600 }))}.s`;
const ok = (body: unknown, status = 200) => HttpResponse.json(body as never, { status });

export function createHandlers(state: MockState) {
  const track = (request: Request) => state.calls.push(`${request.method} ${new URL(request.url).pathname.replace('/api/v1', '')}`);
  const authed = (request: Request) => state.signedIn && !!request.headers.get('authorization');
  const tenant = (request: Request) => state.workspaces.find((w) => w.id === request.headers.get('x-organization-id'));
  const scoped = (path: string, body: (w: MockState['workspaces'][number], request: Request) => unknown) =>
    http.get(`${base}${path}`, ({ request }) => {
      track(request);
      if (!authed(request)) return fail(401, 'UNAUTHORIZED', 'Authentication required');
      const w = tenant(request);
      if (!w) return fail(404, 'NOT_FOUND', 'Organization not found');
      if (w.status !== 'active') return fail(403, 'FORBIDDEN', 'Organization is suspended');
      return ok(body(w, request));
    });
  type Body = Record<string, string>;
  const post = (path: string, handler: (body: Body) => Response) =>
    http.post(`${base}${path}`, async ({ request }) => {
      track(request);
      return handler(((await request.json().catch(() => ({}))) ?? {}) as Body);
    });

  const resolve = (request: Request) => {
    track(request);
    if (!authed(request)) return fail(401, 'UNAUTHORIZED', 'Authentication required');
    const w = tenant(request);
    if (!w) return fail(404, 'NOT_FOUND', 'Organization not found');
    if (w.status !== 'active') return fail(403, 'FORBIDDEN', 'Organization is suspended');
    let db = state.monitoring.get(w.id);
    if (!db) state.monitoring.set(w.id, (db = createMonitoring(w.id, w.name)));
    return db;
  };

  return [
    http.get('*/ready', () => ok({ status: 'ready' })),
    http.get('*/health', () => ok({ status: 'ok', service: 'mock', process: 'api' })),
    http.get(`${base}/auth/csrf`, () => ok({ csrfToken: 'mock-csrf' })),
    post('/auth/refresh', () => (state.signedIn ? ok({ accessToken: token() }, 201) : fail(401, 'UNAUTHORIZED', 'Authentication required'))),
    post('/auth/login', (b) => {
      if (b.password !== MOCK_PASSWORD) return fail(401, 'UNAUTHORIZED', 'Invalid email or password');
      if (b.email?.startsWith('new')) return fail(403, 'FORBIDDEN', 'Verify your email before signing in');
      if (b.email?.startsWith('totp') && !b.totpCode) return fail(401, 'UNAUTHORIZED', 'Two-factor code required');
      if (b.totpCode && b.totpCode !== '123456') return fail(401, 'UNAUTHORIZED', 'Invalid two-factor code');
      state.signedIn = true;
      state.persist(true);
      return ok({ accessToken: token(), user: { ...user, email: b.email } }, 201);
    }),
    post('/auth/logout', () => {
      state.signedIn = false;
      state.persist(false);
      return ok({ message: 'Signed out' }, 201);
    }),
    post('/auth/register', (b) => {
      if (b.email?.startsWith('taken')) return fail(409, 'CONFLICT', 'Email already registered');
      if (b.referralCode === 'BADCODE') return fail(400, 'VALIDATION_ERROR', 'Invalid referral code');
      return ok({ userId: user.id, organizationId: ORG_A, message: 'Check your email' }, 201);
    }),
    post('/auth/verify-email', (b) => (b.token === MOCK_TOKEN ? ok({ message: 'Verified' }, 201) : fail(400, 'VALIDATION_ERROR', 'This verification link is invalid or has expired'))),
    post('/auth/resend-verification', () => ok({ message: 'Sent' }, 201)),
    post('/auth/forgot-password', () => ok({ message: 'Sent' }, 201)),
    post('/auth/reset-password', (b) => (b.token === MOCK_TOKEN ? ok({ message: 'Reset' }, 201) : fail(400, 'VALIDATION_ERROR', 'This reset link is invalid or has expired'))),
    post('/invitations/accept', (b) => (b.token === MOCK_TOKEN ? ok({ organizationId: ORG_A, message: 'Accepted' }, 201) : fail(409, 'CONFLICT', 'Sign in to accept this invitation'))),
    http.get(`${base}/users/me`, ({ request }) => (authed(request) ? ok(state.user) : fail(401, 'UNAUTHORIZED', 'Authentication required'))),
    http.get(`${base}/users/me/organizations`, ({ request }) => (authed(request) ? ok(state.workspaces.map((w) => ({ ...w, name: state.monitoring.get(w.id)?.org.name ?? w.name }))) : fail(401, 'UNAUTHORIZED', 'Authentication required'))),
    post('/organizations', (b) => {
      const id = crypto.randomUUID();
      state.workspaces.push({ id, name: b.name ?? 'New', slug: id, status: 'active', country_code: 'NG', role: 'owner' });
      state.monitoring.set(id, createMonitoring(id, b.name ?? 'New', true));
      return ok({ organizationId: id }, 201);
    }),
    scoped('/notifications', () => state.notifications),
    http.post(`${base}/notifications/:id/read`, ({ params }) => {
      const n = state.notifications.find((x) => x.id === params.id);
      if (!n) return fail(404, 'NOT_FOUND', 'Not found');
      n.read_at = new Date().toISOString();
      return ok(n, 201);
    }),
    ...workspaceHandlers(state, resolve, track, state.user, MOCK_PASSWORD, ORG_B),
    ...monitoringHandlers(resolve, user.id, state.delay),
  ];
}
