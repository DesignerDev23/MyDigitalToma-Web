import { endpoints, type CallArgs, type EndpointName, type ResponseOf } from '@mdt/api';
import { keepPreviousData, useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { useSession } from '../session/session-provider';
import { useApi } from './context';

type ReadArgs<K extends EndpointName> = Pick<CallArgs<K>, 'id' | 'query'>;

export function queryKeyFor<K extends EndpointName>(workspaceId: string | undefined, name: K, args: ReadArgs<K> = {}) {
  const { auth } = endpoints[name];
  const scope = auth === 'tenant' ? ['ws', workspaceId] : [auth === 'user' ? 'account' : 'public'];
  return args.id || args.query ? [...scope, name, args.id ?? null, args.query ?? null] : [...scope, name];
}

type Options<K extends EndpointName> = Omit<UseQueryOptions<ResponseOf<K>, unknown, ResponseOf<K>, ReturnType<typeof queryKeyFor<K>>>, 'queryKey' | 'queryFn'> & {
  keepPrevious?: boolean;
};

/** Reads an endpoint. Workspace data is always cached under the workspace id. */
export function useEndpoint<K extends EndpointName>(name: K, args: ReadArgs<K> = {}, options: Options<K> = {}) {
  const api = useApi();
  const { workspace } = useSession();
  const tenant = endpoints[name].auth === 'tenant';
  const organizationId = tenant ? workspace?.id : undefined;
  const { keepPrevious, enabled, ...rest } = options;
  return useQuery({
    ...(keepPrevious ? { placeholderData: keepPreviousData } : {}),
    ...rest,
    enabled: (!tenant || !!organizationId) && (enabled ?? true),
    queryKey: queryKeyFor(organizationId, name, args),
    queryFn: ({ signal }) => api.call(name, { ...args, signal, organizationId }),
  });
}

/** Writes to an endpoint and refreshes the named reads afterwards. */
export function useApiMutation<K extends EndpointName>(name: K, options: { invalidates?: EndpointName[]; onSuccess?: (data: ResponseOf<K>, args: CallArgs<K>) => void; onError?: (error: unknown) => void } = {}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { workspace } = useSession();
  return useMutation<ResponseOf<K>, unknown, CallArgs<K>>({
    mutationFn: (args) => api.call(name, { organizationId: endpoints[name].auth === 'tenant' ? workspace?.id : undefined, ...args }),
    onSuccess: async (data, args) => {
      const invalidates = new Set<string>(options.invalidates ?? []);
      if (invalidates.size) {
        void queryClient.invalidateQueries({ predicate: (q) => invalidates.has(String(q.queryKey[0] === 'ws' ? q.queryKey[2] : q.queryKey[1])) });
      }
      options.onSuccess?.(data, args);
    },
    onError: options.onError,
  });
}
