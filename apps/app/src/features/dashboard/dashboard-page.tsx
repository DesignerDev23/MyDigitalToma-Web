import type { Dashboard } from '@mdt/api';
import { Button, Card, cn, Dialog, EmptyState, formatDate, Icon, IconTile, ListSkeleton, SentimentChip, Skeleton, SkeletonBlock, sourceInfo, StatCard, StatSkeleton, UsageRing } from '@mdt/ui';
import { Bell, Bookmark, Check, Circle, ListChecks, Newspaper, Presentation, Radar, Sparkles, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useOrganization, useTimeZone, useUsage } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { BarListChart, DonutChart, summarise, TrendChart } from '../../components/charts';
import { Panel, RunBadge, TextLink } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { frequencyLabel, isActiveRun, mentionDate, mentionTitle, plural } from '../../lib/labels';
import { drill, mentionsLink } from '../../lib/mention-filters';
import { keys, readStored, store } from '../../lib/storage';
import { useCan } from '../../permissions/gate';
import { useWorkspace } from '../../session/session-provider';
import { timeAgo } from '../../shell/notifications';
import { AnalysisPanel } from '../analysis/analysis-panel';
import { CollectButton, useRunCompletion } from '../collection/collection';
import { dashboardCharts, share } from './dashboard-data';

function Skeleton3() {
  return (
    <SkeletonBlock label="Loading">
      <ListSkeleton rows={3} />
    </SkeletonBlock>
  );
}

function Checklist({ data }: { data: Dashboard }) {
  const workspace = useWorkspace();
  const key = `${keys.checklist}-${workspace.id}`;
  const [hidden, setHidden] = useState(() => readStored(key) === '1');
  const keywords = useEndpoint('keywords', {}, { enabled: !hidden });
  const sources = useEndpoint('sources', {}, { enabled: !hidden });
  const alerts = useEndpoint('alerts', {}, { enabled: !hidden });
  const members = useEndpoint('memberships', {}, { enabled: !hidden, staleTime: 60_000 });
  if (hidden || !keywords.data || !sources.data || !alerts.data || !members.data) return null;
  const steps = [
    { label: 'Add words to track', done: keywords.data.some((k) => k.kind === 'include'), to: '/settings/keywords' },
    { label: 'Turn on sources', done: sources.data.some((s) => s.enabled), to: '/settings/sources' },
    { label: 'Run your first search', done: !!data.lastRun, to: '/collection' },
    { label: 'Create an alert', done: alerts.data.length > 0, to: '/alerts' },
    { label: 'Invite a teammate', done: members.data.length > 1, to: '/settings/team' },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  return (
    <Panel
      title="Finish setting up"
      icon={ListChecks}
      description={`${done} of ${steps.length} done`}
      className="mb-5"
      action={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            store(key, '1');
            setHidden(true);
          }}
        >
          Hide
        </Button>
      }
    >
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {steps.map((s) => (
          <li key={s.label}>
            <Link to={s.to} className={cn('flex h-full min-h-11 items-center gap-2.5 rounded-md border px-3 py-2 text-label font-medium transition-colors hover:border-accent', s.done ? 'bg-subtle text-fg-muted' : 'text-fg')}>
              <Icon icon={s.done ? Check : Circle} size={16} className={s.done ? 'text-positive' : 'text-fg-muted'} />
              <span className={cn(s.done && 'line-through')}>{s.label}</span>
              <span className="sr-only">{s.done ? '(done)' : '(to do)'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Usage() {
  const usage = useUsage();
  const keywords = useEndpoint('keywords');
  return (
    <Panel title="This month" description={usage.data ? `Since ${formatDate(usage.data.periodStart, 'UTC')}` : undefined} action={<TextLink to="/billing">Billing</TextLink>}>
      <QueryState query={usage} skeleton={<Skeleton3 />} compact>
        {(u) => {
          const rings = [
            { label: 'Mentions', used: u.used.monthly_mentions, limit: u.limits.monthly_mentions },
            ...(keywords.data ? [{ label: 'Search words', used: keywords.data.filter((k) => k.kind === 'include').length, limit: u.limits.search_words }] : []),
            { label: 'Smart searches', used: u.used.smart_searches, limit: u.limits.smart_searches },
            { label: 'AI briefings', used: u.used.ai_briefings, limit: u.limits.ai_briefings },
          ].filter((r) => r.limit > 0);
          return (
            <div className="grid gap-5 sm:grid-cols-2">
              {rings.map((r) => (
                <UsageRing key={r.label} {...r} />
              ))}
            </div>
          );
        }}
      </QueryState>
    </Panel>
  );
}

function RecentAlerts() {
  const events = useEndpoint('alertEvents');
  const write = useCan()('alerts.write');
  return (
    <Panel title="Recent alerts" icon={Bell} action={<TextLink to="/alerts">All alerts</TextLink>}>
      <QueryState query={events} skeleton={<Skeleton3 />} compact>
        {(list) =>
          list.length ? (
            <ul className="divide-y">
              {list.slice(0, 4).map((e) => (
                <li key={e.id}>
                  <Link to={e.mention_id ? `/mentions/${e.mention_id}` : '/alerts'} className="py-row -mx-2 block rounded-md px-2 hover:bg-hover">
                    <p className="font-medium text-fg">{e.title}</p>
                    {e.body && <p className="line-clamp-2 text-label text-fg-soft">{e.body}</p>}
                    <p className="mt-0.5 text-label text-fg-muted">{timeAgo(e.created_at)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              compact
              icon={Bell}
              title="No alerts yet"
              description="Alerts appear here when a rule is triggered."
              action={
                <Button asChild size="sm" variant="secondary">
                  <Link to="/alerts">{write ? 'Set up an alert' : 'View alerts'}</Link>
                </Button>
              }
            />
          )
        }
      </QueryState>
    </Panel>
  );
}

function LastRun({ run }: { run: Dashboard['lastRun'] }) {
  const schedule = useEndpoint('collectionSettings');
  const usage = useUsage();
  const frequency = schedule.data?.effectiveIntervalMinutes ?? usage.data?.limits.check_frequency_minutes;
  const scheduleNote = !schedule.data
    ? frequency
      ? ` · Searches run ${frequencyLabel(frequency)}`
      : ''
    : !schedule.data.enabled
      ? ' · Automatic search is off'
      : schedule.data.scheduleMode === 'daily'
        ? ` · Searches run daily at ${schedule.data.dailyTime ?? '09:00'}`
        : frequency
          ? ` · Searches run ${frequencyLabel(frequency)}`
          : '';
  return (
    <Panel title="Last search" icon={Radar} action={<TextLink to="/collection">History</TextLink>}>
      {run ? (
        <Link to={`/collection/${run.id}`} className="-m-2 flex flex-col gap-2 rounded-md p-2 hover:bg-hover">
          <RunBadge status={run.status} />
          <p className="font-display text-section text-fg">{isActiveRun(run.status) ? 'Searching now' : run.status === 'failed' ? 'Did not finish' : `${plural(run.mentions_saved, 'new mention')}`}</p>
          <p className="text-label text-fg-muted">
            {timeAgo(run.finished_at ?? run.started_at ?? run.created_at)}
            {scheduleNote}
          </p>
        </Link>
      ) : (
        <p className="text-fg-soft">No searches have run yet.</p>
      )}
    </Panel>
  );
}

function Content({ data }: { data: Dashboard }) {
  const navigate = useNavigate();
  const tz = useTimeZone();
  const charts = useMemo(() => dashboardCharts(data), [data]);
  const [fair, setFair] = useState(false);
  const t = data.totals;
  const go = (to: string) => void navigate(to);
  const pickSentiment = (key: string) => {
    if (key !== 'fair') return go(drill.sentiment(key));
    if (charts.neutral && charts.mixed) return setFair(true);
    go(drill.sentiment(charts.mixed ? 'mixed' : 'neutral'));
  };

  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-12">
      <StatCard className="md:col-span-2 xl:col-span-4" emphasis label="Mentions" icon={Newspaper} value={t.mentions} trend={charts.trend.map((p) => p.value)} hint="All time · trend over 30 days" onClick={() => go('/mentions')} />
      <StatCard className="xl:col-span-3" label="Relevant" icon={Target} value={t.relevant} hint={share(t.relevant, t.mentions)} onClick={() => go('/insights')} />
      <StatCard className="xl:col-span-3" label="Analysed" icon={Sparkles} value={t.analyzed} hint={t.pending ? `${plural(t.pending, 'mention')} waiting` : share(t.analyzed, t.mentions)} onClick={() => go(mentionsLink({ analysisStatus: 'analyzed' }))} />
      <StatCard className="md:col-span-2 xl:col-span-2" label="Bookmarked" icon={Bookmark} value={t.bookmarked} hint={share(t.bookmarked, t.mentions)} onClick={() => go(mentionsLink({ bookmarked: true }))} />

      <TrendChart className="md:col-span-2 xl:col-span-8" title="Mentions over 30 days" description="Select a day to see its mentions" summary={summarise('Mentions over 30 days', charts.trend)} data={charts.trend} onSelect={(d) => go(drill.day(d))} downloadable />
      <DonutChart className="md:col-span-2 xl:col-span-4" title="Sentiment" description="Fair combines neutral and mixed" summary={summarise('Sentiment', charts.sentiment)} data={charts.sentiment} onSelect={pickSentiment} downloadable />

      <Panel title="Recent mentions" className="md:col-span-2 xl:col-span-7" action={<TextLink to="/mentions">All mentions</TextLink>}>
        {data.recent.length ? (
          <ul className="divide-y">
            {data.recent.slice(0, 6).map((m) => {
              const source = sourceInfo(m.source);
              return (
                <li key={m.id}>
                  <Link to={`/mentions/${m.id}`} className="py-row -mx-2 flex items-start gap-3 rounded-md px-2 hover:bg-hover">
                    <IconTile icon={source.icon} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium text-fg">{mentionTitle(m)}</span>
                      <span className="mt-0.5 block text-label text-fg-muted">
                        {source.label} · {formatDate(mentionDate(m), tz)}
                        {m.topic && ` · ${m.topic}`}
                      </span>
                    </span>
                    <SentimentChip sentiment={m.sentiment} className="hidden sm:inline-flex" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState compact title="No recent mentions" description="New mentions will show up here." action={<CollectButton />} />
        )}
      </Panel>
      <div className="flex min-w-0 flex-col gap-5 md:col-span-2 xl:col-span-5">
        <LastRun run={data.lastRun} />
        <AnalysisPanel />
      </div>

      <BarListChart className="xl:col-span-6" title="Top topics" summary={summarise('Top topics', charts.topics)} data={charts.topics} onSelect={(k) => go(drill.topic(k))} downloadable />
      <BarListChart className="xl:col-span-6" title="Top sources" summary={summarise('Top sources', charts.sources)} data={charts.sources} onSelect={(k) => go(drill.source(k))} downloadable />

      <div className="min-w-0 md:col-span-2 xl:col-span-7">
        <Usage />
      </div>
      <div className="min-w-0 md:col-span-2 xl:col-span-5">
        <RecentAlerts />
      </div>

      <Dialog open={fair} onOpenChange={setFair} size="sm" title="Fair mentions" description="Choose which group to open.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="secondary" onClick={() => go(drill.sentiment('neutral'))}>
            Neutral ({charts.neutral})
          </Button>
          <Button variant="secondary" onClick={() => go(drill.sentiment('mixed'))}>
            Mixed ({charts.mixed})
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default function DashboardPage() {
  useTitle('Dashboard');
  const workspace = useWorkspace();
  const org = useOrganization();
  const can = useCan();
  const dashboard = useEndpoint('dashboard', {}, { refetchInterval: (q) => (isActiveRun(q.state.data?.lastRun?.status) ? 3000 : 120_000) });
  useRunCompletion(dashboard.data?.lastRun);
  const keywords = useEndpoint('keywords', {}, { enabled: dashboard.data?.totals.mentions === 0 });
  const brand = org.data?.brand_name || org.data?.name || workspace.name;

  return (
    <>
      <PageHeader
        eyebrow={brand}
        title="Dashboard"
        actions={
          <>
            {!!dashboard.data?.totals.mentions && (
              <Button asChild variant="secondary">
                <Link to="/present">
                  <Icon icon={Presentation} size={18} />
                  Present
                </Link>
              </Button>
            )}
            <CollectButton follow={false} />
          </>
        }
      />
      <QueryState
        query={dashboard}
        skeleton={
          <SkeletonBlock label="Loading dashboard" className="grid gap-5 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <StatSkeleton key={i} />
            ))}
            <Skeleton className="h-72 rounded-lg md:col-span-3" />
            <Skeleton className="h-72 rounded-lg" />
          </SkeletonBlock>
        }
      >
        {(data) => (
          <>
            {can('keywords.write') && <Checklist data={data} />}
            {data.totals.mentions ? (
              <Content data={data} />
            ) : (
              <div className="grid gap-5 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  {keywords.data && !keywords.data.some((k) => k.kind === 'include') ? (
                    <EmptyState
                      title="Start with the words to track"
                      description="Add your brand or product name so MyDigitalToma knows what to look for."
                      action={
                        <Button asChild>
                          <Link to="/settings/keywords">{can('keywords.write') ? 'Add keywords' : 'View keywords'}</Link>
                        </Button>
                      }
                    />
                  ) : (
                    <EmptyState
                      title={isActiveRun(data.lastRun?.status) ? 'Your first search is running' : 'No mentions yet'}
                      description={isActiveRun(data.lastRun?.status) ? 'Mentions will appear here as soon as they are found.' : 'Search for mentions to start your record.'}
                      action={<CollectButton follow={false} />}
                    />
                  )}
                </Card>
                <div className="flex flex-col gap-5">
                  <LastRun run={data.lastRun} />
                  <AnalysisPanel />
                </div>
              </div>
            )}
          </>
        )}
      </QueryState>
    </>
  );
}
