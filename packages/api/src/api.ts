import { ApiClient, compact, type ClientOptions, type QueryValue } from './client';
import { endpoints, isUuid, REFERENCE_PATTERN, type CallArgs, type EndpointName, type LoginInput, type ResponseOf } from './endpoints';
import { ApiError } from './errors';
import { collectionRunSchema, type CollectionRun } from './schemas';

function resolvePath(path: string, id: string | undefined): string {
  if (path.includes(':reference')) {
    if (!id || !REFERENCE_PATTERN.test(id)) throw new ApiError(400, 'VALIDATION_ERROR', 'That payment reference is not valid', { path });
    return path.replace(':reference', encodeURIComponent(id));
  }
  if (path.includes(':id')) {
    if (!isUuid(id)) throw new ApiError(404, 'NOT_FOUND', 'Not found', { path });
    return path.replace(':id', id);
  }
  return path;
}

/** Endpoints where an empty string is meaningful are none; passwords keep their spaces. */
function prepareBody(body: unknown): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  return compact(body as Record<string, unknown>);
}

export function createApi(options: ClientOptions) {
  const client = new ApiClient(options);

  async function call<K extends EndpointName>(name: K, args: CallArgs<K> = {}): Promise<ResponseOf<K>> {
    const spec = endpoints[name];
    return (await client.request({
      method: spec.method,
      path: resolvePath(spec.path, args.id),
      schema: spec.schema,
      auth: spec.auth,
      body: prepareBody(args.body),
      query: args.query as Record<string, QueryValue> | undefined,
      timeoutMs: spec.timeoutMs,
      signal: args.signal,
      organizationId: args.organizationId,
    })) as ResponseOf<K>;
  }

  return {
    client,
    call,
    async login(input: LoginInput) {
      const result = await call('login', { body: input });
      client.signIn(result.accessToken);
      return result.user;
    },
    logout: () => client.logout(),
    files: {
      report: (id: string, signal?: AbortSignal) => client.download(resolvePath('/reports/:id/file', id), 'report.pdf', signal),
      export: (id: string, format: 'csv' | 'xlsx', signal?: AbortSignal) => client.download(resolvePath('/exports/:id/file', id), `mentions.${format}`, signal),
      invoice: (id: string, signal?: AbortSignal) => client.download(resolvePath('/billing/invoices/:id/pdf', id), 'invoice.pdf', signal),
    },
    /** Streams collection run updates. Callers should fall back to polling on failure. */
    async watchCollection(id: string, onUpdate: (run: CollectionRun) => void, signal?: AbortSignal) {
      const response = await client.stream(resolvePath('/collection/runs/:id/events', id), signal);
      const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
      if (!reader) throw new ApiError(0, 'NETWORK_ERROR', 'Streaming is unavailable');
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          const data = frame
            .split(/\r?\n/)
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.slice(5).trim())
            .join('\n');
          if (!data) continue;
          try {
            const parsed = collectionRunSchema.safeParse(JSON.parse(data));
            if (parsed.success) onUpdate(parsed.data);
          } catch {
            // Ignore malformed frames; the next one arrives shortly.
          }
        }
      }
    },
  };
}

export type Api = ReturnType<typeof createApi>;
