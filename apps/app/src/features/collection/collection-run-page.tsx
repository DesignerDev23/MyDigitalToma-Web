import { Badge, Banner, Button, Card, EmptyState, Icon, SegmentedControl, sourceInfo, StagedProgress, Stepper } from '@mdt/ui';
import { CircleAlert, Info, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { BackLink, Details, Fact, Panel, RunBadge } from '../../components/kit';
import { PageHeader, PageSkeleton, QueryState, useTitle } from '../../components/states';
import { normaliseBrand } from '../../lib/errors';
import { formatDateTime, isActiveRun, plural } from '../../lib/labels';
import { CollectButton, runDuration, triggerLabel, useCollectionRun } from './collection';

const levels = {
  info: { icon: Info, label: 'Info', className: 'text-fg-muted' },
  warn: { icon: TriangleAlert, label: 'Warning', className: 'text-warning' },
  error: { icon: CircleAlert, label: 'Error', className: 'text-negative' },
};

/** Swaps connector codes in log text for friendly names. */
export function readableLog(message: string) {
  return normaliseBrand(message)
    .replace(/\b(newsapi|google_news|smart_search)\b/gi, (code) => sourceInfo(code.toLowerCase()).label)
    .replace(/\bapify\b/gi, 'social search');
}

export default function CollectionRunPage() {
  useTitle('Collection run');
  const { id = '' } = useParams();
  const query = useCollectionRun(id);
  const tz = useTimeZone();
  const [level, setLevel] = useState<'all' | 'issues'>('all');
  const clock = new Intl.DateTimeFormat('en-NG', { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: tz });

  return (
    <>
      <BackLink to="/collection">Collection runs</BackLink>
      <QueryState query={query} skeleton={<PageSkeleton />}>
        {(run) => {
          const active = isActiveRun(run.status);
          const issues = run.logs.filter((l) => l.level !== 'info');
          const logs = level === 'issues' ? issues : run.logs;
          const step = run.status === 'pending' ? 0 : run.status === 'running' ? 1 : 2;
          return (
            <>
              <PageHeader
                eyebrow={triggerLabel(run.trigger)}
                title={active ? 'Searching for mentions' : run.status === 'failed' ? 'Search did not finish' : `${plural(run.mentions_saved, 'new mention')} found`}
                description={formatDateTime(run.created_at, tz)}
                actions={
                  !active && (
                    <>
                      {run.mentions_saved > 0 && (
                        <Button asChild variant="secondary">
                          <Link to="/mentions">View mentions</Link>
                        </Button>
                      )}
                      <CollectButton label="Search again" />
                    </>
                  )
                }
              />
              <div className="flex flex-col gap-5">
                <Card className="flex flex-col gap-6">
                  <Stepper
                    current={run.status === 'completed' ? 3 : step}
                    loading={active}
                    steps={[
                      { id: 'queued', label: 'Queued' },
                      { id: 'searching', label: 'Searching' },
                      { id: 'done', label: run.status === 'failed' ? 'Stopped' : 'Finished', error: run.status === 'failed' },
                    ]}
                  />
                  {active && <StagedProgress stages={['Waiting to start…', 'Checking your sources for new mentions…']} current={step} />}
                  {run.status === 'failed' && (
                    <Banner tone="error" title="This search stopped early">
                      Mentions found before it stopped are kept. Try again in a few minutes.
                      <Details text={run.error_message} />
                    </Banner>
                  )}
                  <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    <Fact label="Status">
                      <RunBadge status={run.status} />
                    </Fact>
                    <Fact label="New mentions">
                      <span className="tabular">{run.mentions_saved}</span>
                    </Fact>
                    <Fact label="Started">{run.started_at ? formatDateTime(run.started_at, tz) : 'Not yet'}</Fact>
                    <Fact label="Duration">{runDuration(run) ?? (active ? 'In progress' : 'Unknown')}</Fact>
                  </dl>
                </Card>
                <Panel
                  title="Activity log"
                  action={
                    run.logs.length > 0 && (
                      <SegmentedControl
                        label="Filter log"
                        value={level}
                        onValueChange={setLevel}
                        options={[
                          { value: 'all', label: 'All', count: run.logs.length },
                          { value: 'issues', label: 'Issues', count: issues.length },
                        ]}
                      />
                    )
                  }
                >
                  {logs.length ? (
                    <ol className="divide-y">
                      {logs.map((log) => {
                        const l = levels[log.level] ?? levels.info;
                        return (
                          <li key={log.id} className="py-row flex items-start gap-3">
                            <Icon icon={l.icon} size={18} className={`mt-0.5 ${l.className}`} aria-label={l.label} />
                            <div className="min-w-0 flex-1">
                              <p className="break-words text-fg-body">{readableLog(log.message)}</p>
                              <p className="mt-1 flex flex-wrap items-center gap-2 text-label text-fg-muted">
                                <time dateTime={log.created_at} className="tabular">
                                  {clock.format(new Date(log.created_at))}
                                </time>
                                {log.connector_code && <Badge icon={sourceInfo(log.connector_code).icon}>{sourceInfo(log.connector_code).label}</Badge>}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <EmptyState compact icon={Info} title={level === 'issues' ? 'No issues' : 'No activity yet'} description={level === 'issues' ? 'Every source reported normally.' : active ? 'Updates appear here as each source is checked.' : 'This search did not record any activity.'} />
                  )}
                </Panel>
              </div>
            </>
          );
        }}
      </QueryState>
    </>
  );
}
