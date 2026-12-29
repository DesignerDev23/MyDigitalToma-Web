import { endpoints, isApiError, type CallArgs, type EndpointName, type ResponseOf } from '@mdt/api';
import { useToast } from '@mdt/ui';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { errorMessage } from '../lib/errors';
import { useSession } from '../session/session-provider';
import { useApi } from './context';
import { queryKeyFor, useEndpoint } from './hooks';

export const mentionReads: EndpointName[] = ['dashboard', 'insights', 'mentions', 'mention', 'analysisStatus', 'usage'];

export function invalidate(client: QueryClient, names: EndpointName[]) {
  const wanted = new Set<string>(names);
  return client.invalidateQueries({ predicate: (q) => wanted.has(String(q.queryKey[0] === 'ws' ? q.queryKey[2] : q.queryKey[1])) });
}

export function useInvalidate() {
  const client = useQueryClient();
  return useCallback((...names: EndpointName[]) => invalidate(client, names), [client]);
}

export function useSetCached() {
  const client = useQueryClient();
  const id = useSession().workspace?.id;
  return useCallback(
    <K extends EndpointName>(name: K, update: (old: ResponseOf<K>) => ResponseOf<K>, args: Pick<CallArgs<K>, 'id' | 'query'> = {}) =>
      client.setQueryData<ResponseOf<K>>(queryKeyFor(id, name, args), (old) => (old === undefined ? old : update(old))),
    [client, id],
  );
}

interface ActionOptions<K extends EndpointName> {
  invalidates?: EndpointName[];
  success?: string | ((data: ResponseOf<K>, args: CallArgs<K>) => string | undefined);
  failure?: string;
  /** Leave the error for the caller to show inline. */
  inline?: boolean;
  describe?: (error: unknown) => string;
  onSuccess?: (data: ResponseOf<K>, args: CallArgs<K>) => void;
}

/**
 * A write with a toast for the result. `run` resolves to the response, or undefined on failure.
 * Calls made while one is in flight are ignored.
 */
export function useAction<K extends EndpointName>(name: K, options: ActionOptions<K> = {}) {
  const api = useApi();
  const client = useQueryClient();
  const toast = useToast();
  const workspaceId = useSession().workspace?.id;
  const busy = useRef(false);
  const latest = useRef(options);
  latest.current = options;

  const mutation = useMutation<ResponseOf<K>, unknown, CallArgs<K>>({
    mutationFn: (args) => api.call(name, { organizationId: endpoints[name].auth === 'tenant' ? workspaceId : undefined, ...args }),
    onSuccess: (data, args) => {
      const o = latest.current;
      if (o.invalidates?.length) void invalidate(client, o.invalidates);
      const message = typeof o.success === 'function' ? o.success(data, args) : o.success;
      if (message) toast.success(message);
      o.onSuccess?.(data, args);
    },
    onError: (error) => {
      const o = latest.current;
      if (o.inline || (isApiError(error) && error.status === 402)) return;
      toast.error(o.failure ?? 'That did not work', (o.describe ?? errorMessage)(error));
    },
    onSettled: () => {
      busy.current = false;
    },
  });

  const { mutateAsync } = mutation;
  const run = useCallback(
    async (args: CallArgs<K> = {}): Promise<ResponseOf<K> | undefined> => {
      if (busy.current) return undefined;
      busy.current = true;
      try {
        return await mutateAsync(args);
      } catch {
        return undefined;
      }
    },
    [mutateAsync],
  );

  const message = mutation.error ? (options.describe ?? errorMessage)(mutation.error) : undefined;
  return { run, pending: mutation.isPending, error: mutation.error, message, reset: mutation.reset, variables: mutation.variables, data: mutation.data };
}

export const useOrganization = () => useEndpoint('organization', {}, { staleTime: 60_000 });
export const useUsage = () => useEndpoint('usage', {}, { staleTime: 60_000 });
export const useSubscription = () => useEndpoint('subscription', {}, { staleTime: 60_000 });
const zones = new Map<string, string>();
function validZone(zone: string) {
  let known = zones.get(zone);
  if (!known) {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
      known = zone;
    } catch {
      known = 'Africa/Lagos';
    }
    zones.set(zone, known);
  }
  return known;
}
export const useTimeZone = () => validZone(useOrganization().data?.timezone ?? 'Africa/Lagos');

export type CreditMetric = 'monthly_mentions' | 'smart_searches' | 'ai_briefings' | 'exports';

export function useCredits(metric: CreditMetric) {
  const usage = useUsage();
  const limit = usage.data?.limits[metric];
  const used = usage.data?.used[metric] ?? 0;
  return {
    usage,
    limit,
    used,
    remaining: limit === undefined ? undefined : Math.max(0, limit - used),
    locked: limit !== undefined && limit <= 0,
    exhausted: limit !== undefined && limit > 0 && used >= limit,
  };
}
