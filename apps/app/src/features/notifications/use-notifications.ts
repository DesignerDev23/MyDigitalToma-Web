import type { AppNotification } from '@mdt/api';
import { useToast, type NotificationItem } from '@mdt/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useApi } from '../../api/context';
import { queryKeyFor, useEndpoint } from '../../api/hooks';
import { errorMessage, normaliseBrand } from '../../lib/errors';
import { useWorkspace } from '../../session/session-provider';
import { notificationIcon, notificationTarget, timeAgo } from '../../shell/notifications';

export function toItem(n: AppNotification): NotificationItem {
  return { id: n.id, title: normaliseBrand(n.title), body: n.body && normaliseBrand(n.body), time: timeAgo(n.created_at), unread: !n.read_at, icon: notificationIcon(n.type) };
}

export function useNotifications() {
  const api = useApi();
  const workspace = useWorkspace();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const query = useEndpoint('notifications', {}, { refetchInterval: 60_000, staleTime: 30_000 });
  const organizationId = workspace.id;

  const markRead = useMutation({
    mutationFn: async (ids: string[]) => {
      // A few at a time, so a long list stays inside the rate limit.
      for (let i = 0; i < ids.length; i += 4) {
        const batch = await Promise.all(ids.slice(i, i + 4).map((id) => api.call('readNotification', { id, organizationId })));
        const byId = new Map(batch.map((n) => [n.id, n]));
        queryClient.setQueryData<AppNotification[]>(queryKeyFor(organizationId, 'notifications'), (list) => list?.map((n) => byId.get(n.id) ?? n));
      }
    },
    onError: (error) => toast.error('Could not mark notifications as read', errorMessage(error)),
  });
  const { mutate } = markRead;

  const list = query.data;
  const items = useMemo(() => (list ?? []).map(toItem), [list]);
  const open = useCallback(
    (id: string) => {
      const n = list?.find((item) => item.id === id);
      if (!n) return;
      if (!n.read_at) mutate([n.id]);
      const target = notificationTarget(n);
      if (target) void navigate(target);
    },
    [list, mutate, navigate],
  );
  const markAll = useCallback(() => {
    const ids = (list ?? []).filter((n) => !n.read_at).map((n) => n.id);
    if (ids.length) mutate(ids);
  }, [list, mutate]);

  return { query, items, open, markAll, marking: markRead.isPending };
}
