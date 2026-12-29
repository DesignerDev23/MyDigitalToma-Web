import type { z } from 'zod';
import { ApiClient, type ClientOptions, type QueryValue } from '../client';
import { isUuid } from '../endpoints';
import { ApiError } from '../errors';
import { bodies, quotaMetrics, type Body, type BodyName } from './bodies';
import { platformEndpoints, type PlatformArgs, type PlatformEndpoint, type PlatformResponse, type PlatformSpec } from './endpoints';
import * as s from './schemas';

export * from './bodies';
export * from './endpoints';
export { accuracyLanguages, accuracySentiments, connectorCodes, queues, staffRoles, subscriptionStatuses, usageMetrics } from './schemas';
export type { AccuracyLanguage, AccuracyMetrics, AccuracySentiment, ConnectorCode, Queue, Score, StaffRole, SubscriptionStatus, UsageMetric } from './schemas';
export { s as platformSchemas };

export const ADMIN_SESSION = 'mdt-admin-session';

const segments: Record<string, readonly string[]> = { code: s.connectorCodes, metric: quotaMetrics, queue: s.queues };

export function platformPath(path: string, id?: string, sub?: string): string {
  return path.replace(/:(\w+)/g, (_, name: string) => {
    const value = name !== 'id' && path.includes(':id') ? sub : id;
    const allowed = segments[name];
    const valid = allowed ? !!value && allowed.includes(value) : isUuid(value);
    if (!valid) throw new ApiError(404, 'NOT_FOUND', 'Not found', { path });
    return value as string;
  });
}

/** Validates a body against its strict schema and drops undefined keys. */
export function platformBody<K extends BodyName>(name: K, input: Body<K>): z.output<(typeof bodies)[K]> {
  const parsed = bodies[name].safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message)).join('; ');
    throw new ApiError(400, 'VALIDATION_ERROR', message);
  }
  return Object.fromEntries(Object.entries(parsed.data as Record<string, unknown>).filter(([, value]) => value !== undefined)) as z.output<(typeof bodies)[K]>;
}

function platformQuery(spec: PlatformSpec<z.ZodType, BodyName, unknown>, query: unknown) {
  if (!query) return undefined;
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query as Record<string, QueryValue>)) {
    if (spec.query.includes(key)) out[key] = value;
  }
  return out;
}

export type Staff = z.output<typeof s.staffSchema>;
export type LoginResult = { kind: 'signed-in'; staff: Staff } | { kind: 'setup'; setupToken: string };

export function createPlatformApi(options: ClientOptions) {
  const client = new ApiClient({
    ...options,
    refreshPath: '/platform/auth/refresh',
    logoutPath: '/platform/auth/logout',
    defaultAuth: 'user',
    sessionName: ADMIN_SESSION,
    sessionBody: {},
  });

  async function call<K extends PlatformEndpoint>(name: K, args: PlatformArgs<K> = {}): Promise<PlatformResponse<K>> {
    const spec = platformEndpoints[name] as unknown as PlatformSpec<z.ZodType, BodyName, unknown>;
    const path = platformPath(spec.path, args.id, args.sub);
    let body: unknown;
    if (spec.body) body = platformBody(spec.body, (args.body ?? {}) as Body<BodyName>);
    else if (spec.method === 'POST') body = {};
    return (await client.request({
      method: spec.method,
      path,
      schema: spec.schema,
      body,
      query: platformQuery(spec, args.query),
      timeoutMs: spec.timeoutMs,
      signal: args.signal,
    })) as PlatformResponse<K>;
  }

  return {
    client,
    call,
    async login(input: Body<'login'>): Promise<LoginResult> {
      const result = await client.request({ method: 'POST', path: '/platform/auth/login', schema: s.loginSchema, auth: 'public', body: platformBody('login', input) });
      if ('setupToken' in result) return { kind: 'setup', setupToken: result.setupToken };
      client.signIn(result.accessToken);
      return { kind: 'signed-in', staff: result.staff };
    },
    setupTotp: (setupToken: string) => client.request({ method: 'POST', path: '/platform/auth/totp/setup', schema: s.totpSetup, body: {}, bearer: setupToken }),
    confirmTotp: (setupToken: string, code: string) =>
      client.request({ method: 'POST', path: '/platform/auth/totp/confirm', schema: s.message, body: platformBody('totpConfirm', { code }), bearer: setupToken }),
    logout: () => client.logout(),
    invoicePdf: (id: string, signal?: AbortSignal) => client.download(platformPath('/platform/invoices/:id/pdf', id), 'invoice.pdf', signal),
  };
}

export type PlatformApi = ReturnType<typeof createPlatformApi>;
