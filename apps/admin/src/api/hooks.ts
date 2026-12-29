import type { PlatformArgs, PlatformEndpoint, PlatformResponse } from '@mdt/api/platform';
import { useToast } from '@mdt/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { errorMessage } from '../lib/errors';
import { useCan } from '../permissions/gate';
import { useApi } from './context';

type ReadArgs<K extends PlatformEndpoint> = Pick<PlatformArgs<K>, 'id' | 'query'>;

export const queryKeyFor = <K extends PlatformEndpoint>(name: K, args: ReadArgs<K> = {}) => ['admin', name, args.id ?? null, args.query ?? {}] as const;

type Options<K extends PlatformEndpoint> = Omit<UseQueryOptions<PlatformResponse<K>>, 'queryKey' | 'queryFn'> & { keepPrevious?: boolean; uncancellable?: boolean };

/** Reads an endpoint. Never fires when the signed-in role lacks access. */
export function useEndpoint<K extends PlatformEndpoint>(name: K, args: ReadArgs<K> = {}, options: Options<K> = {}) {
  const api = useApi();
  const allowed = useCan().call(name);
  const { keepPrevious, uncancellable, enabled = true, ...rest } = options;
  return useQuery<PlatformResponse<K>>({
    ...(keepPrevious ? { placeholderData: keepPreviousData } : {}),
    ...rest,
    queryKey: queryKeyFor(name, args),
    queryFn: (context) => api.call(name, uncancellable ? args : { ...args, signal: context.signal }),
    enabled: allowed && enabled !== false,
  });
}

export function invalidate(client: QueryClient, names: PlatformEndpoint[]) {
  const wanted = new Set<string>(names);
  return client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'admin' && wanted.has(String(q.queryKey[1])) });
}

export function useInvalidate() {
  const client = useQueryClient();
  return useCallback((...names: PlatformEndpoint[]) => invalidate(client, names), [client]);
}

interface ActionOptions<K extends PlatformEndpoint> {
  invalidates?: PlatformEndpoint[];
  success?: string | ((data: PlatformResponse<K>) => string | undefined);
  failure?: string;
  inline?: boolean;
  onSuccess?: (data: PlatformResponse<K>) => void;
}

/** A write. `run` resolves to true on success and false on failure. Never retried. */
export function useAction<K extends PlatformEndpoint>(name: K, options: ActionOptions<K> = {}) {
  const api = useApi();
  const client = useQueryClient();
  const toast = useToast();
  const busy = useRef(false);
  const latest = useRef(options);
  latest.current = options;

  const mutation = useMutation<PlatformResponse<K>, unknown, PlatformArgs<K>>({
    retry: false,
    mutationFn: (args) => api.call(name, args),
    onSuccess: (data) => {
      const o = latest.current;
      if (o.invalidates?.length) void invalidate(client, o.invalidates);
      const message = typeof o.success === 'function' ? o.success(data) : o.success;
      if (message) toast.success(message);
      o.onSuccess?.(data);
    },
    onError: (error) => {
      if (!latest.current.inline) toast.error(latest.current.failure ?? 'That did not work', errorMessage(error));
    },
    onSettled: () => {
      busy.current = false;
    },
  });
  const { mutateAsync } = mutation;
  const run = useCallback(
    async (args: PlatformArgs<K> = {}) => {
      if (busy.current) return false;
      busy.current = true;
      try {
        await mutateAsync(args);
        return true;
      } catch {
        return false;
      }
    },
    [mutateAsync],
  );
  return { run, pending: mutation.isPending, error: mutation.error, message: mutation.error ? errorMessage(mutation.error) : undefined, reset: mutation.reset, data: mutation.data, variables: mutation.variables };
}

export type Row<K extends PlatformEndpoint> = PlatformResponse<K> extends Array<infer R> ? R : never;
