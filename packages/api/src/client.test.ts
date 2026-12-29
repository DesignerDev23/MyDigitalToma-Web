import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApi } from './api';
import { buildQuery, compact, filenameFrom, type GenerationMarker } from './client';
import { ApiError, toApiError } from './errors';
import type { SessionChannel, SessionLock, SessionMessage } from './session';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const unauthorized = (message = 'Authentication required') => json({ error: { code: 'UNAUTHORIZED', message } }, 401);
const jwt = (n: number) => `h.${btoa(JSON.stringify({ sub: 'u1', sid: `s${n}`, exp: 4_000_000_000 }))}.s`;

/** A fake browser: shared cookies, a shared lock and a message bus between tabs. */
function browser() {
  let generation = 0;
  let refreshes = 0;
  let csrfCalls = 0;
  let csrfValid = 'csrf-0';
  let tail: Promise<unknown> = Promise.resolve();
  const lock: SessionLock = (fn) => {
    const run = tail.then(fn, fn);
    tail = run.catch(() => undefined);
    return run;
  };
  let mark = 0;
  const marker: GenerationMarker = { read: () => mark, bump: () => void (mark += 1) };
  const buses = new Set<Set<(m: SessionMessage) => void>>();
  const channel = (): SessionChannel => {
    const own = new Set<(m: SessionMessage) => void>();
    buses.add(own);
    return {
      post: (m) => buses.forEach((b) => b !== own && queueMicrotask(() => b.forEach((l) => l(m)))),
      subscribe: (l) => (own.add(l), () => own.delete(l)),
      close: () => buses.delete(own),
    };
  };
  const requests: Array<{ path: string; init: RequestInit; headers: Headers }> = [];
  let expired = new Set<string>();
  let alive = true;

  const fetchImpl: typeof fetch = async (input, init = {}) => {
    const path = new URL(String(input)).pathname;
    const headers = new Headers(init.headers);
    requests.push({ path, init, headers });
    await new Promise((r) => setTimeout(r, 2));
    if (path === '/auth/csrf') {
      csrfValid = `csrf-${++csrfCalls}`;
      return json({ csrfToken: csrfValid });
    }
    if (path === '/auth/refresh') {
      if (headers.get('x-csrf-token') !== csrfValid) return json({ error: { code: 'CSRF_FAILED', message: 'CSRF validation failed' } }, 403);
      if (!alive) return unauthorized('Invalid refresh token');
      refreshes += 1;
      generation += 1;
      return json({ accessToken: jwt(generation) }, 201);
    }
    if (path === '/auth/logout') return json({ message: 'bye' }, 201);
    const bearer = headers.get('authorization')?.slice(7) ?? '';
    if (!bearer || expired.has(bearer)) return unauthorized();
    if (path === '/auth/change-password') return unauthorized('Current password is incorrect');
    return json({ ok: true });
  };

  const tab = () => createApi({ baseUrl: 'https://api.test', fetch: fetchImpl, lock, channel: channel(), marker });
  const get = (api: ReturnType<typeof tab>) => api.client.request({ path: '/thing', schema: z.object({ ok: z.boolean() }), auth: 'user' });

  return {
    tab,
    get,
    requests,
    refreshes: () => refreshes,
    expire: (n: number) => void (expired = new Set([...expired, jwt(n)])),
    rotateCsrf: () => void (csrfValid = 'elsewhere'),
    revoke: () => void (alive = false),
  };
}

describe('session refresh', () => {
  it('queues concurrent 401s behind one refresh', async () => {
    const b = browser();
    const api = b.tab();
    expect(await api.client.restore()).toBe(true);
    b.expire(1);
    await Promise.all([b.get(api), b.get(api), b.get(api)]);
    expect(b.refreshes()).toBe(2);
    expect(api.client.sessionId).toBe('s2');
  });

  it('refreshes once across tabs and shares the new token', async () => {
    const b = browser();
    const one = b.tab();
    await one.client.restore();
    const two = b.tab();
    await two.client.restore();
    expect(b.refreshes()).toBe(1);

    b.expire(1);
    await Promise.all([b.get(one), b.get(two), b.get(two)]);
    expect(b.refreshes()).toBe(2);
    expect(one.client.sessionId).toBe('s2');
    expect(two.client.sessionId).toBe('s2');
  });

  it('fetches a new CSRF token once after CSRF_FAILED', async () => {
    const b = browser();
    const api = b.tab();
    await api.client.restore();
    b.rotateCsrf();
    b.expire(1);
    await expect(b.get(api)).resolves.toEqual({ ok: true });
  });

  it('does not refresh on a rejected form value', async () => {
    const b = browser();
    const api = b.tab();
    await api.client.restore();
    await expect(api.call('changePassword', { body: { currentPassword: 'x', newPassword: 'Password12345' } })).rejects.toThrow('Current password is incorrect');
    expect(b.refreshes()).toBe(1);
  });

  it('ends the session in every tab when refresh is refused', async () => {
    const b = browser();
    const one = b.tab();
    await one.client.restore();
    const two = b.tab();
    await two.client.restore();
    const events: string[] = [];
    two.client.onSession((e) => events.push(e));
    b.revoke();
    b.expire(1);
    await expect(b.get(one)).rejects.toBeInstanceOf(ApiError);
    await Promise.resolve();
    expect(one.client.hasSession).toBe(false);
    expect(two.client.hasSession).toBe(false);
    expect(events).toEqual(['expired']);
  });

  it('clears the session on logout and sends CSRF only where required', async () => {
    const b = browser();
    const api = b.tab();
    await api.client.restore();
    await b.get(api);
    await api.logout();
    expect(api.client.hasSession).toBe(false);
    const withCsrf = b.requests.filter((r) => r.headers.has('x-csrf-token')).map((r) => r.path);
    expect(withCsrf).toEqual(['/auth/refresh', '/auth/logout']);
    expect(b.requests.every((r) => r.init.credentials === 'include')).toBe(true);
    expect(b.requests.every((r) => !r.headers.has('content-type'))).toBe(true);
  });
});

describe('requests', () => {
  it('sends the workspace header and rejects malformed ids before calling', async () => {
    const b = browser();
    const api = b.tab();
    await expect(api.call('mention', { id: 'not-a-uuid' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(b.requests).toHaveLength(0);
    await api.client.restore();
    api.client.setOrganization('11111111-1111-4111-8111-111111111111');
    await expect(api.call('dashboard')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    expect(b.requests.at(-1)?.headers.get('x-organization-id')).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('omits empty optional values', () => {
    expect(buildQuery({ q: '', limit: 20, source: undefined, bookmarked: false })).toBe('?limit=20&bookmarked=false');
    expect(compact({ email: 'a@b.c', referralCode: ' ', website: null })).toEqual({ email: 'a@b.c', website: null });
  });

  it('reads both error shapes and download names', async () => {
    const nest = await toApiError(json({ statusCode: 404, message: 'Cannot GET /x', error: 'Not Found' }, 404));
    expect(nest.code).toBe('NOT_FOUND');
    const v = await toApiError(json({ error: { code: 'VALIDATION_ERROR', message: 'a; b' } }, 400));
    expect(v.issues).toEqual(['a', 'b']);
    expect(filenameFrom('attachment; filename="report-2026-11.pdf"', 'x.pdf')).toBe('report-2026-11.pdf');
    expect(filenameFrom(null, 'x.pdf')).toBe('x.pdf');
  });
});
