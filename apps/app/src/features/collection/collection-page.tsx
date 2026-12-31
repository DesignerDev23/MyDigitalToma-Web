import { Banner, Button, Card, EmptyState, Timeline } from '@mdt/ui';
import { Check, Clock, Radar, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useCredits, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Credits, ListLoading, PausedNote, RunBadge } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { formatDateTime, frequencyLabel, plural, statusOf } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';
import { CollectButton, runDuration, triggerLabel, useCollectionRuns, useRunCompletion } from './collection';
import { CollectionSettingsCard } from './collection-settings';

const icons = { completed: Check, failed: X, running: Radar, pending: Clock };

export default function CollectionPage() {
  useTitle('Collection runs');
  const runs = useCollectionRuns();
  const keywords = useEndpoint('keywords');
  const credits = useCredits('monthly_mentions');
  const paused = useMonitoringPaused();
  const can = useCan();
  const navigate = useNavigate();
  const tz = useTimeZone();
  useRunCompletion(runs.data?.[0]);
  const schedule = useEndpoint('collectionSettings');
  const frequency = schedule.data?.effectiveIntervalMinutes ?? credits.usage.data?.limits.check_frequency_minutes;
  const noKeywords = !!keywords.data && !keywords.data.some((k) => k.kind === 'include');
  const description = !schedule.data
    ? 'Every search for new mentions is recorded here.'
    : !schedule.data.enabled
      ? 'Automatic search is off. You can still search yourself, and every search is recorded here.'
      : schedule.data.scheduleMode === 'daily'
        ? `MyDigitalToma searches once a day at ${schedule.data.dailyTime ?? '09:00'}. You can also search yourself.`
        : frequency
          ? `MyDigitalToma searches for new mentions ${frequencyLabel(frequency)}. You can also search yourself.`
          : 'Every search for new mentions is recorded here.';

  return (
    <>
      <PageHeader
        title="Collection runs"
        description={description}
        actions={<CollectButton />}
      />
      <div className="mb-5">
        <CollectionSettingsCard />
      </div>
      {paused && <PausedNote>New searches are paused until your plan is renewed.</PausedNote>}
      {noKeywords && (
        <Banner
          tone="info"
          title="Add a word to track"
          className="mb-5"
          action={
            can('keywords.write') && (
              <Button asChild size="sm">
                <Link to="/settings/keywords">Add keyword</Link>
              </Button>
            )
          }
        >
          Searches need at least one tracked keyword.
        </Banner>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <QueryState query={runs} skeleton={<ListLoading label="Loading collection runs" />}>
          {(list) => (
            <Card as="section">
              <h2 className="mb-5 text-card-title">Recent searches</h2>
              <Timeline
                onItemClick={(id) => void navigate(`/collection/${id}`)}
                empty={<EmptyState title="No searches yet" description="Start a search to collect your first mentions." action={<CollectButton />} />}
                items={list.map((run) => ({
                  id: run.id,
                  tone: statusOf(run.status).tone,
                  icon: icons[run.status],
                  title: run.status === 'completed' ? `${plural(run.mentions_saved, 'new mention')} found` : run.status === 'failed' ? 'Search did not finish' : 'Searching for mentions',
                  time: timeAgo(run.created_at),
                  dateTime: run.created_at,
                  description: (
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-fg-muted">
                      <RunBadge status={run.status} />
                      <span>{triggerLabel(run.trigger)}</span>
                      <span>{formatDateTime(run.created_at, tz)}</span>
                      {runDuration(run) && <span className="tabular">Took {runDuration(run)}</span>}
                    </span>
                  ),
                }))}
              />
            </Card>
          )}
        </QueryState>
        <Card as="section" className="flex flex-col gap-4">
          <h2 className="text-card-title">Mention allowance</h2>
          <Credits metric="monthly_mentions" label="Mentions this month" />
          <p className="text-label text-fg-muted">Search results are cached for 30 minutes, so repeating a search straight away rarely finds more.</p>
        </Card>
      </div>
    </>
  );
}
