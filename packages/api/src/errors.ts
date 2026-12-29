export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'QUOTA_EXCEEDED'
  | 'PAYMENT_REQUIRED'
  | 'FORBIDDEN'
  | 'CSRF_FAILED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'ACCOUNT_LOCKED'
  | 'NOT_CONFIGURED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'SERVER_ERROR'
  | (string & {});

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly retryAfterMs?: number;
  readonly path?: string;

  constructor(status: number, code: ErrorCode, message: string, extra: { retryAfterMs?: number; path?: string } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfterMs = extra.retryAfterMs;
    this.path = extra.path;
  }

  /** True for failures worth retrying without changing the request. */
  get retryable() {
    return this.status === 0 || this.status >= 500 || this.code === 'RATE_LIMITED';
  }

  get issues(): string[] {
    return this.code === 'VALIDATION_ERROR' ? this.message.split('; ').filter(Boolean) : [this.message];
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

const statusCodes: Record<number, ErrorCode> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  402: 'PAYMENT_REQUIRED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'RATE_LIMITED',
};

const formAuthFailures = new Set(['Current password is incorrect', 'Invalid two-factor code', 'Two-factor code required', 'Invalid email or password']);

/** Whether a 401 means the session itself is stale rather than a rejected form value. */
export const isSessionError = (error: ApiError) => error.status === 401 && !formAuthFailures.has(error.message);

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
}

export async function toApiError(response: Response, path?: string): Promise<ApiError> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  const extra = { retryAfterMs: parseRetryAfter(response.headers.get('retry-after')), path };
  const fallback = statusCodes[response.status] ?? (response.status >= 500 ? 'SERVER_ERROR' : 'UNKNOWN');
  if (body && typeof body === 'object') {
    const record = body as { error?: unknown; message?: unknown };
    if (record.error && typeof record.error === 'object') {
      const inner = record.error as { code?: unknown; message?: unknown };
      return new ApiError(
        response.status,
        typeof inner.code === 'string' ? inner.code : fallback,
        typeof inner.message === 'string' ? inner.message : response.statusText,
        extra,
      );
    }
    if (record.message) {
      const message = Array.isArray(record.message) ? record.message.join('; ') : String(record.message);
      return new ApiError(response.status, fallback, message, extra);
    }
  }
  return new ApiError(response.status, fallback, response.statusText || 'Request failed', extra);
}
