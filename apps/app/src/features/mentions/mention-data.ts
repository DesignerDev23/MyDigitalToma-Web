import type { Mention, MentionDetail, ResponseOf } from '@mdt/api';
import { useToast } from '@mdt/ui';
import { keepPreviousData, useInfiniteQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { useApi } from '../../api/context';
import { queryKeyFor } from '../../api/hooks';
import { errorMessage } from '../../lib/errors';
import type { MentionFilters } from '../../lib/mention-filters';
import { useWorkspace } from '../../session/session-provider';

type Page = ResponseOf<'mentions'>;
const PAGE_SIZE = 20;

export function useMentionList(filters: MentionFilters) {
  const api = useApi();
  const workspace = useWorkspace();
  return useInfiniteQuery({
    queryKey: ['ws', workspace.id, 'mentions', 'list', filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => api.call('mentions', { query: { ...filters, limit: PAGE_SIZE, cursor: pageParam }, signal, organizationId: workspace.id }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });
}

const isList = (key: readonly unknown[], workspaceId: string) => key[0] === 'ws' && key[1] === workspaceId && key[2] === 'mentions' && key[3] === 'list';

export function cachedMentions(client: QueryClient, workspaceId: string): Mention[] {
  const seen = new Map<string, Mention>();
  for (const [, data] of client.getQueriesData<InfiniteData<Page>>({ predicate: (q) => isList(q.queryKey, workspaceId) })) {
    for (const page of data?.pages ?? []) for (const m of page.items) seen.set(m.id, m);
  }
  return [...seen.values()];
}

export function patchMention(client: QueryClient, workspaceId: string, id: string, patch: Partial<Mention>) {
  client.setQueriesData<InfiniteData<Page>>({ predicate: (q) => isList(q.queryKey, workspaceId) }, (data) =>
    data && { ...data, pages: data.pages.map((p) => ({ ...p, items: p.items.map((m) => (m.id === id ? { ...m, ...patch } : m)) })) },
  );
  client.setQueryData<MentionDetail>(queryKeyFor(workspaceId, 'mention', { id }), (old) => old && { ...old, ...patch });
}

export function useKnownTags() {
  const client = useQueryClient();
  const workspace = useWorkspace();
  return [...new Set(cachedMentions(client, workspace.id).flatMap((m) => m.tags))].sort();
}

/** Flips the bookmark straight away and rolls back if the request fails. */
export function useBookmark() {
  const api = useApi();
  const client = useQueryClient();
  const toast = useToast();
  const { id: workspaceId } = useWorkspace();
  const busy = useRef(new Set<string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  const toggle = useCallback(
    async (mention: Pick<Mention, 'id' | 'bookmarked_at'>, next: boolean) => {
      const { id, bookmarked_at } = mention;
      if (busy.current.has(id)) return;
      busy.current.add(id);
      setPending(new Set(busy.current));
      await client.cancelQueries({ predicate: (q) => isList(q.queryKey, workspaceId) || (q.queryKey[2] === 'mention' && q.queryKey[3] === id) });
      patchMention(client, workspaceId, id, { bookmarked_at: next ? new Date().toISOString() : null });
      try {
        const result = await api.call(next ? 'bookmark' : 'unbookmark', { id, organizationId: workspaceId });
        patchMention(client, workspaceId, id, { bookmarked_at: result.bookmarked_at });
        void client.invalidateQueries({ queryKey: queryKeyFor(workspaceId, 'dashboard') });
        void client.invalidateQueries({ predicate: (q) => isList(q.queryKey, workspaceId) && (q.queryKey[4] as MentionFilters).bookmarked !== undefined, refetchType: 'none' });
      } catch (error) {
        patchMention(client, workspaceId, id, { bookmarked_at });
        toast.error(next ? 'Could not bookmark' : 'Could not remove bookmark', errorMessage(error));
      } finally {
        busy.current.delete(id);
        setPending(new Set(busy.current));
      }
    },
    [api, client, toast, workspaceId],
  );
  return { toggle, pending };
}

export function useTags(id: string) {
  const api = useApi();
  const client = useQueryClient();
  const toast = useToast();
  const { id: workspaceId } = useWorkspace();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const save = async (tags: string[]) => {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const result = await api.call('setTags', { id, body: { tags }, organizationId: workspaceId });
      patchMention(client, workspaceId, id, { tags: result.tags });
      void client.invalidateQueries({ predicate: (q) => isList(q.queryKey, workspaceId) && !!(q.queryKey[4] as MentionFilters).tag, refetchType: 'none' });
      toast.success('Tags saved');
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setPending(false);
    }
  };
  return { save, pending, error };
}
