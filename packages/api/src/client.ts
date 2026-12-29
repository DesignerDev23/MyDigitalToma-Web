import type { z } from 'zod';
import { ApiError, isApiError, isSessionError, toApiError } from './errors';
import { browserChannel, browserLock, readTokenClaims, type SessionChannel, type SessionLock, type SessionMessage } from './session';

export type QueryValue = string | number | boolean | null | undefined;
export type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
export type Auth = 'public' | 'user' | 'tenant';

export interface RequestOptions<S extends z.ZodType> {
  method?: Method;
  path: string;
  schema: S;
  auth?: Auth;
  body?: unknown;
  query?: Record<string, QueryValue>;
  timeoutMs?: number;
  signal?: AbortSignal;
  organizationId?: string;
  /** Sends this request with a one-off bearer token that never becomes the session token. */
  bearer?: string;
}

export interface DownloadedFile {
  blob: Blob;
  filename: string;
}

export type SessionListener = (event: 'signed-out' | 'expired' | 'signed-in-elsewhere') => void;

export interface ClientOptions {
  baseUrl: string;
  healthUrl?: string;
  fetch?: typeof fetch;
  lock?: SessionLock;
  channel?: SessionChannel;
  marker?: GenerationMarker;
  defaultTimeoutMs?: number;
  onError?: (error: ApiError) => void;
  refreshPath?: string;
  logoutPath?: string;
  csrfPath?: string;
  defaultAuth?: Auth;
  /** Prefix for the lock, channel and generation marker names. */
  sessionName?: string;
  /** Body sent with refresh and logout. */
  sessionBody?: unknown;
}

/** A shared counter that shows another tab refreshed. Holds no secret. */
export interface GenerationMarker {
  read: () => number;
  bump: () => void;
}

function storageMarker(key = 'mdt-session-generation'): GenerationMarker {
  let fallback = 0;
  return {
    read: () => {
      try {
        return Number(localStorage.getItem(key)) || 0;
      } catch {
        return fallback;
      }
    },
    bump: () => {
      try {
        localStorage.setItem(key, String(Date.now() + Math.random()));
      } catch {
        fallback += 1;
      }
    },
  };
}

const GENERATION_WAIT_MS = 250;

/** Drops empty optional values so the API never receives "" for an omitted field. */
export function compact<T extends Record<string, unknown>>(input: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || (typeof value === 'string' && !value.trim() && !/password/i.test(key))) continue;
    out[key] = value;
  }
  return out as Partial<T>;
}

export function buildQuery(query?: Record<string, QueryValue>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) params.set(key, text);
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

export function filenameFrom(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const encoded = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition)?.[1];
  const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  let name = encoded ?? plain;
  if (encoded) {
    try {
      name = decodeURIComponent(encoded.trim());
    } catch {
      name = plain;
    }
  }
  const clean = name?.replace(/[\\/:*?"<>|\r\n]/g, '_').trim();
  return clean || fallback;
}

export class ApiClient {
  readonly baseUrl: string;
  private readonly healthUrl: string;
  private readonly fetcher: typeof fetch;
  private readonly lock: SessionLock;
  private readonly channel: SessionChannel;
  private readonly marker: GenerationMarker;
  private readonly defaultTimeoutMs: number;
  private readonly tabId = Math.random().toString(36).slice(2);
  private accessToken: string | null = null;
  private csrfToken: string | null = null;
  private csrfInFlight: Promise<string> | null = null;
  private refreshInFlight: Promise<string> | null = null;
  private organizationId: string | null = null;
  private generation: number;
  private readonly listeners = new Set<SessionListener>();
  private readonly errorListeners = new Set<(error: ApiError) => void>();
  private tokenArrived: Array<() => void> = [];
  private unsubscribe: () => void;
  private readonly refreshPath: string;
  private readonly logoutPath: string;
  private readonly csrfPath: string;
  private readonly defaultAuth: Auth;
  private readonly sessionBody: unknown;

  constructor(options: ClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.healthUrl = (options.healthUrl ?? '').replace(/\/+$/, '');
    this.fetcher = options.fetch ?? ((input, init) => fetch(input, init));
    const name = options.sessionName ?? 'mdt-session';
    this.lock = options.lock ?? browserLock(name);
    this.channel = options.channel ?? browserChannel(name);
    this.marker = options.marker ?? storageMarker(`${name}-generation`);
    this.refreshPath = options.refreshPath ?? '/auth/refresh';
    this.logoutPath = options.logoutPath ?? '/auth/logout';
    this.csrfPath = options.csrfPath ?? '/auth/csrf';
    this.defaultAuth = options.defaultAuth ?? 'tenant';
    this.sessionBody = options.sessionBody;
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 20_000;
    this.generation = this.marker.read();
    if (options.onError) this.errorListeners.add(options.onError);
    this.unsubscribe = this.channel.subscribe((message) => this.receive(message));
  }

  destroy() {
    this.unsubscribe();
    this.channel.close();
  }

  get hasSession() {
    return this.accessToken !== null;
  }

  get sessionId() {
    return readTokenClaims(this.accessToken).sid;
  }

  get currentOrganization() {
    return this.organizationId;
  }

  setOrganization(id: string | null) {
    this.organizationId = id;
  }

  onSession(listener: SessionListener) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  onError(listener: (error: ApiError) => void) {
    this.errorListeners.add(listener);
    return () => void this.errorListeners.delete(listener);
  }

  private receive(message: SessionMessage) {
    if (!message || message.from === this.tabId) return;
    switch (message.type) {
      case 'token': {
        const before = readTokenClaims(this.accessToken).sub;
        const after = readTokenClaims(message.accessToken).sub;
        this.accessToken = message.accessToken;
        this.generation = this.marker.read();
        this.tokenArrived.splice(0).forEach((resolve) => resolve());
        if (before && after && before !== after) this.emit('signed-in-elsewhere');
        break;
      }
      case 'csrf':
        this.csrfToken = message.csrfToken;
        break;
      case 'hello':
        if (this.accessToken) this.channel.post({ type: 'token', accessToken: this.accessToken, from: this.tabId });
        if (this.csrfToken) this.channel.post({ type: 'csrf', csrfToken: this.csrfToken, from: this.tabId });
        break;
      case 'login':
        this.emit('signed-in-elsewhere');
        break;
      case 'logout':
        this.clear();
        this.emit(message.expired ? 'expired' : 'signed-out');
        break;
    }
  }

  private emit(event: Parameters<SessionListener>[0]) {
    this.listeners.forEach((listener) => listener(event));
  }

  private clear() {
    this.accessToken = null;
    this.organizationId = null;
  }

  private setToken(token: string) {
    this.accessToken = token;
    this.marker.bump();
    this.generation = this.marker.read();
    this.channel.post({ type: 'token', accessToken: token, from: this.tabId });
  }

  endSession(expired = false) {
    this.clear();
    this.channel.post({ type: 'logout', expired, from: this.tabId });
    this.emit(expired ? 'expired' : 'signed-out');
  }

  csrf(force = false): Promise<string> {
    if (this.csrfToken && !force) return Promise.resolve(this.csrfToken);
    this.csrfInFlight ??= (async () => {
      const response = await this.send({ method: 'GET', path: this.csrfPath });
      const body = (await response.json()) as { csrfToken?: string };
      if (!body.csrfToken) throw new ApiError(response.status, 'INVALID_RESPONSE', 'Missing CSRF token', { path: this.csrfPath });
      this.csrfToken = body.csrfToken;
      this.channel.post({ type: 'csrf', csrfToken: body.csrfToken, from: this.tabId });
      return body.csrfToken;
    })().finally(() => {
      this.csrfInFlight = null;
    });
    return this.csrfInFlight;
  }

  /** Must be called while holding the session lock. */
  private async csrfPost(path: string, token?: string | null): Promise<Response> {
    try {
      return await this.send({ method: 'POST', path, token, body: this.sessionBody, csrf: await this.csrf() });
    } catch (error) {
      if (!isApiError(error) || error.code !== 'CSRF_FAILED') throw error;
      return this.send({ method: 'POST', path, token, body: this.sessionBody, csrf: await this.csrf(true) });
    }
  }

  private async refreshLocked(): Promise<string> {
    try {
      const response = await this.csrfPost(this.refreshPath);
      const body = (await response.json()) as { accessToken?: string };
      if (!body.accessToken) throw new ApiError(response.status, 'INVALID_RESPONSE', 'Missing access token', { path: this.refreshPath });
      this.setToken(body.accessToken);
      return body.accessToken;
    } catch (error) {
      if (isApiError(error) && error.status === 401) {
        if (this.accessToken) this.endSession(true);
        this.clear();
      }
      throw error;
    }
  }

  private nextToken(ms: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      this.tokenArrived.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  private async awaitPeerToken() {
    if (this.marker.read() === this.generation) return;
    this.channel.post({ type: 'hello', from: this.tabId });
    await this.nextToken(GENERATION_WAIT_MS);
    this.generation = this.marker.read();
  }

  /**
   * Single-flight, cross-tab refresh. If another request or tab already
   * replaced `stale`, that newer token is reused.
   */
  refresh(stale: string | null = this.accessToken): Promise<string> {
    if (this.accessToken && this.accessToken !== stale) return Promise.resolve(this.accessToken);
    this.refreshInFlight ??= this.lock(async () => {
      await this.awaitPeerToken();
      if (this.accessToken && this.accessToken !== stale) return this.accessToken;
      return this.refreshLocked();
    }).finally(() => {
      this.refreshInFlight = null;
    });
    return this.refreshInFlight;
  }

  /** Restores a session from the refresh cookie, reusing an open tab's token when possible. */
  async restore(): Promise<boolean> {
    try {
      await this.lock(async () => {
        if (this.marker.read() !== this.generation) await this.awaitPeerToken();
        else if (!this.accessToken && this.generation) {
          this.channel.post({ type: 'hello', from: this.tabId });
          await this.nextToken(40);
        }
        const usable = this.accessToken && (readTokenClaims(this.accessToken).exp ?? Infinity) * 1000 > Date.now() + 30_000;
        if (usable) return;
        await this.csrf();
        await this.refreshLocked();
      });
      return this.hasSession;
    } catch (error) {
      if (isApiError(error) && (error.status === 401 || error.status === 403)) return false;
      throw error;
    }
  }

  signIn(accessToken: string) {
    this.setToken(accessToken);
    this.channel.post({ type: 'login', from: this.tabId });
  }

  async logout() {
    try {
      if (!this.accessToken) return;
      await this.lock(async () => {
        await this.awaitPeerToken();
        if (!this.accessToken) return;
        try {
          await this.csrfPost(this.logoutPath, this.accessToken);
        } catch (error) {
          if (!isApiError(error) || error.status !== 401) throw error;
          const response = await this.csrfPost(this.refreshPath);
          const body = (await response.json()) as { accessToken: string };
          await this.csrfPost(this.logoutPath, body.accessToken);
        }
      });
    } catch {
      // Local state is cleared regardless.
    } finally {
      this.endSession();
    }
  }

  private async send(init: {
    method: Method;
    path: string;
    body?: unknown;
    query?: Record<string, QueryValue>;
    token?: string | null;
    csrf?: string;
    organizationId?: string | null;
    timeoutMs?: number;
    signal?: AbortSignal;
    stream?: boolean;
  }): Promise<Response> {
    const headers = new Headers({ Accept: init.stream ? 'text/event-stream' : 'application/json' });
    if (init.body !== undefined) headers.set('Content-Type', 'application/json');
    if (init.token) headers.set('Authorization', `Bearer ${init.token}`);
    if (init.organizationId) headers.set('X-Organization-Id', init.organizationId);
    if (init.csrf) headers.set('X-CSRF-Token', init.csrf);
    const timeout = AbortSignal.timeout(init.timeoutMs ?? this.defaultTimeoutMs);
    const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    let response: Response;
    try {
      response = await this.fetcher(`${this.baseUrl}${init.path}${buildQuery(init.query)}`, {
        method: init.method,
        headers,
        credentials: 'include',
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal,
      });
    } catch (error) {
      if (init.signal?.aborted) throw error;
      if (timeout.aborted) throw new ApiError(0, 'TIMEOUT', 'The request took too long', { path: init.path });
      throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server', { path: init.path });
    }
    if (!response.ok) throw await toApiError(response, init.path);
    return response;
  }

  private async authorised(init: Parameters<ApiClient['send']>[0] & { auth: Auth }): Promise<Response> {
    if (init.auth === 'public') return this.send(init);
    const organizationId = init.auth === 'tenant' ? (init.organizationId ?? this.organizationId) : null;
    if (init.auth === 'tenant' && !organizationId) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'No workspace is selected', { path: init.path });
    }
    let token = this.accessToken ?? (await this.refresh(null));
    if (this.refreshInFlight) token = await this.refreshInFlight;
    try {
      return await this.send({ ...init, token, organizationId });
    } catch (error) {
      if (!isApiError(error) || !isSessionError(error)) throw error;
      const next = await this.refresh(token);
      try {
        return await this.send({ ...init, token: next, organizationId });
      } catch (retryError) {
        if (isApiError(retryError) && isSessionError(retryError) && this.accessToken === next) this.endSession(true);
        throw retryError;
      }
    }
  }

  private report(error: unknown) {
    if (isApiError(error)) this.errorListeners.forEach((listener) => listener(error));
    return error;
  }

  async request<S extends z.ZodType>(options: RequestOptions<S>): Promise<z.output<S>> {
    const { schema, auth = this.defaultAuth, method = 'GET', bearer, ...rest } = options;
    try {
      const response = bearer ? await this.send({ ...rest, method, token: bearer, organizationId: null }) : await this.authorised({ ...rest, method, auth });
      const data: unknown = response.status === 204 ? undefined : await response.json();
      const parsed = schema.safeParse(data);
      if (!parsed.success) {
        const where = parsed.error.issues[0]?.path.join('.') ?? '';
        throw new ApiError(response.status, 'INVALID_RESPONSE', `Unexpected response from ${rest.path}${where ? ` at ${where}` : ''}`, { path: rest.path });
      }
      return parsed.data;
    } catch (error) {
      if (error instanceof SyntaxError) throw this.report(new ApiError(200, 'INVALID_RESPONSE', 'Unreadable response', { path: rest.path }));
      throw this.report(error);
    }
  }

  async download(path: string, fallbackName: string, signal?: AbortSignal): Promise<DownloadedFile> {
    try {
      const response = await this.authorised({ method: 'GET', path, auth: this.defaultAuth, timeoutMs: 60_000, signal });
      const blob = await response.blob();
      return { blob, filename: filenameFrom(response.headers.get('content-disposition'), fallbackName) };
    } catch (error) {
      throw this.report(error);
    }
  }

  /** Opens an authenticated Server-Sent Events stream. */
  stream(path: string, signal?: AbortSignal, timeoutMs = 40_000): Promise<Response> {
    return this.authorised({ method: 'GET', path, auth: this.defaultAuth, stream: true, timeoutMs, signal });
  }

  async health(kind: 'health' | 'ready' = 'ready'): Promise<boolean> {
    try {
      const response = await this.fetcher(`${this.healthUrl}/${kind}`, { credentials: 'include', signal: AbortSignal.timeout(8_000) });
      if (!response.ok) return false;
      const body = (await response.json()) as { status?: string };
      return body.status === (kind === 'ready' ? 'ready' : 'ok');
    } catch {
      return false;
    }
  }
}
