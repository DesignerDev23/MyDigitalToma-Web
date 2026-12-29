import type { AuditEntry, Membership } from '@mdt/api';
import { Banner, Button, Card, EmptyState, Field, formatDate, SearchInput, Timeline } from '@mdt/ui';
import { RefreshCw, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { FilterSelect, ListLoading, TextLink } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { plural } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { useSession } from '../../session/session-provider';
import { describeEntry, type AuditView } from './audit-labels';

function Activity({ entries, members }: { entries: AuditEntry[]; members: Membership[] }) {
  const timeZone = useTimeZone();
  const selfId = useSession().user?.id;
  const [text, setText] = useState('');
  const [category, setCategory] = useState<string>();
  const [actor, setActor] = useState<string>();

  const views = useMemo(() => {
    const byUser = new Map(members.map((m) => [m.user_id, m]));
    return entries.map((e) => describeEntry(e, byUser, selfId));
  }, [entries, members, selfId]);

  const categoryOptions = useMemo(() => [...new Set(views.map((v) => v.category))].sort().map((c) => ({ value: c, label: c })), [views]);
  const actorOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const v of views) seen.set(v.actorKey, v.actor);
    let unknown = 0;
    return [...seen].map(([value, label]) => ({ value, label: label === 'Former or unknown member' ? `${label} ${++unknown}` : label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [views]);

  const query = text.trim().toLowerCase();
  const shown = views.filter(
    (v) =>
      (!category || v.category === category) &&
      (!actor || v.actorKey === actor) &&
      (!query || `${v.title} ${v.actor} ${v.category}`.toLowerCase().includes(query)),
  );
  const filtered = !!(query || category || actor);
  const clear = () => {
    setText('');
    setCategory(undefined);
    setActor(undefined);
  };

  const days = new Map<string, AuditView[]>();
  for (const v of shown) {
    const day = formatDate(v.entry.created_at, timeZone) || 'Unknown date';
    const list = days.get(day);
    if (list) list.push(v);
    else days.set(day, [v]);
  }
  const clock = new Intl.DateTimeFormat('en-NG', { hour: 'numeric', minute: '2-digit', timeZone });

  return (
    <div className="flex flex-col gap-5">
      <div role="search" aria-label="Filter activity" className="grid gap-3 md:grid-cols-3">
        <Field label="Search">
          <SearchInput aria-label="Search activity" placeholder="Action or person" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Field label="Category">
          <FilterSelect label="Category" all="All categories" value={category} onChange={setCategory} options={categoryOptions} />
        </Field>
        <Field label="Person">
          <FilterSelect label="Person" all="Everyone" value={actor} onChange={setActor} options={actorOptions} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-label text-fg-muted">
          {filtered ? `${shown.length} of ${plural(views.length, 'entry', 'entries')} match.` : `${plural(views.length, 'entry', 'entries')}.`} Only the latest 100 entries are shown and searched.
        </p>
        {filtered && (
          <Button variant="link" size="sm" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
      {shown.length === 0 ? (
        <Card>
          <EmptyState
            compact
            icon={SearchX}
            title="No matching activity"
            description="Try a different search or clear the filters."
            action={
              <Button variant="secondary" onClick={clear}>
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="flex flex-col gap-8">
          {[...days].map(([day, list]) => (
            <div key={day}>
              <h3 className="eyebrow mb-4">{day}</h3>
              <Timeline
                items={list.map((v) => {
                  const at = new Date(v.entry.created_at);
                  return {
                    id: v.entry.id,
                    title: v.title,
                    description: `${v.actor} · ${v.category}`,
                    time: Number.isNaN(at.getTime()) ? undefined : clock.format(at),
                    dateTime: v.entry.created_at,
                    tone: v.tone,
                    icon: v.icon,
                    action: v.link ? (
                      <TextLink to={v.link} className="min-h-7">
                        Open {v.category.toLowerCase()}
                      </TextLink>
                    ) : undefined,
                  };
                })}
              />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

const none: Membership[] = [];

export default function AuditPage() {
  useTitle('Audit log');
  const can = useCan();
  const audit = useEndpoint('audit', {}, { enabled: can('audit.read') });
  const members = useEndpoint('memberships', {}, { enabled: can('members.read') });
  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Audit log"
        description="Who changed what in this workspace."
        actions={
          <Button variant="secondary" icon={RefreshCw} loading={audit.isFetching && !!audit.data} onClick={() => void audit.refetch()}>
            Refresh
          </Button>
        }
      />
      <section aria-labelledby="audit-activity" className="flex flex-col gap-4">
        <h2 id="audit-activity" className="text-section">
          Activity
        </h2>
        {!!members.error && !members.data && (
          <Banner tone="warning" action={<Button variant="secondary" size="sm" loading={members.isFetching} onClick={() => void members.refetch()}>Try again</Button>}>
            Member names did not load, so some activity shows an unknown member.
          </Banner>
        )}
        <QueryState query={audit} skeleton={<ListLoading label="Loading activity" />}>
          {(entries) =>
            entries.length === 0 ? (
              <Card>
                <EmptyState
                  title="No activity yet"
                  description="Changes to this workspace will be recorded here."
                  action={
                    <Button asChild variant="secondary">
                      <Link to="/settings/workspace">Go to workspace settings</Link>
                    </Button>
                  }
                />
              </Card>
            ) : members.isPending && can('members.read') ? (
              <ListLoading label="Loading activity" />
            ) : (
              <Activity entries={entries} members={members.data ?? none} />
            )
          }
        </QueryState>
      </section>
    </>
  );
}
