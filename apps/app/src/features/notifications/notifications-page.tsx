import { Button, Card, cn, EmptyState, formatDate, IconTile, ListSkeleton, SegmentedControl, SkeletonBlock } from '@mdt/ui';
import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { useNotifications } from './use-notifications';

export default function NotificationsPage() {
  useTitle('Notifications');
  const { query, items, open, markAll, marking } = useNotifications();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const unread = items.filter((i) => i.unread).length;
  const shown = filter === 'unread' ? items.filter((i) => i.unread) : items;
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Notifications"
        description="Read status is shared by everyone in this workspace."
        actions={
          <Button variant="secondary" icon={CheckCheck} onClick={markAll} loading={marking} disabled={!unread}>
            Mark all read
          </Button>
        }
      />
      <SegmentedControl
        className="mb-4"
        label="Show notifications"
        value={filter}
        onValueChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: `Unread (${unread})` },
        ]}
      />
      <QueryState
        query={query}
        skeleton={
          <Card>
            <SkeletonBlock label="Loading notifications">
              <ListSkeleton />
            </SkeletonBlock>
          </Card>
        }
      >
        {(list) =>
          shown.length === 0 ? (
            <EmptyState
              icon={unread === 0 && list.length ? CheckCheck : Bell}
              title={list.length ? 'All caught up' : 'No notifications yet'}
              description="Alerts, finished reports and billing updates will appear here."
              action={
                list.length ? (
                  <Button variant="secondary" onClick={() => setFilter('all')}>
                    Show all
                  </Button>
                ) : (
                  <Button asChild variant="secondary">
                    <Link to="/alerts">Set up alerts</Link>
                  </Button>
                )
              }
            />
          ) : (
            <ul className="depth-card divide-y overflow-hidden rounded-lg">
              {shown.map((item) => {
                const created = list.find((n) => n.id === item.id)?.created_at;
                return (
                  <li key={item.id}>
                    <button type="button" onClick={() => open(item.id)} className="py-row px-surface flex w-full items-start gap-4 text-left transition-colors hover:bg-hover focus-visible:-outline-offset-2">
                      <IconTile icon={item.icon ?? Bell} active={item.unread} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-fg', item.unread && 'font-semibold')}>
                          {item.unread && <span className="sr-only">Unread: </span>}
                          {item.title}
                        </span>
                        {item.body && <span className="mt-0.5 block text-fg-soft">{item.body}</span>}
                        <span className="mt-1 block text-label text-fg-muted" title={created ? formatDate(created) : undefined}>
                          {item.time}
                        </span>
                      </span>
                      {item.unread && <span aria-hidden="true" className="signal-dot mt-2" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryState>
    </div>
  );
}
