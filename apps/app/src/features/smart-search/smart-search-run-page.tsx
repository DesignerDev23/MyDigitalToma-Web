import { isUuid } from '@mdt/api';
import { Banner, Button, Card, EmptyState, icons, Skeleton, SkeletonBlock, StatCard, StateView } from '@mdt/ui';
import { Link, useNavigate, useParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { BackLink, Fact, Panel, RunBadge, Waiting } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { formatDateTime } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { duration, isLive, resultsLink, SiteList } from './smart-search-shared';

export default function SmartSearchRunPage() {
  const { id } = useParams();
  const valid = isUuid(id);
  const run = useEndpoint('smartSearchRun', { id }, { enabled: valid, refetchInterval: (q) => (q.state.data && isLive(q.state.data) ? 5000 : false) });
  const timeZone = useTimeZone();
  const navigate = useNavigate();
  const canRun = useCan()('smart_search.run');
  const title = run.data?.query || 'Smart search run';
  useTitle(run.data ? 'Smart search run' : title);

  const again = (
    <Button asChild variant="secondary">
      <Link to="/smart-search">{canRun ? 'Start a new search' : 'Back to smart search'}</Link>
    </Button>
  );

  return (
    <>
      <BackLink to="/smart-search">All searches</BackLink>
      <PageHeader
        eyebrow="Smart search run"
        title={title}
        description={run.data ? `Started ${formatDateTime(run.data.created_at, timeZone)}` : undefined}
        actions={
          run.data && (
            <Button asChild>
              <Link to={resultsLink}>View results</Link>
            </Button>
          )
        }
      />
      {!valid ? (
        <Card>
          <StateView kind="notFound" title="Search not found" action={again} />
        </Card>
      ) : (
        <QueryState
          query={run}
          skeleton={
            <SkeletonBlock label="Loading search" className="grid gap-4 lg:grid-cols-3">
              <Skeleton className="h-40 rounded-lg" />
              <Skeleton className="h-40 rounded-lg lg:col-span-2" />
            </SkeletonBlock>
          }
        >
          {(r) => {
            const took = duration(r.created_at, r.finished_at);
            return (
              <div className="flex flex-col gap-6">
                {r.status === 'failed' && (
                  <Banner tone="error" title="This search did not finish" action={again}>
                    Something went wrong while searching. Try again in a few minutes.
                  </Banner>
                )}
                {isLive(r) && (
                  <Card>
                    <Waiting stages={['Searching social media', 'Saving what we found', 'Finishing up']} every={12000} />
                  </Card>
                )}
                <div className="grid items-start gap-4 lg:grid-cols-3">
                  <StatCard label="Mentions saved" value={r.mentions_saved} icon={icons.mentions} emphasis hint="Found by search" onClick={r.mentions_saved > 0 ? () => void navigate(resultsLink) : undefined} />
                  <Panel title="Search details" className="lg:col-span-2">
                    <dl className="grid gap-5 sm:grid-cols-2">
                      <Fact label="Status">
                        <RunBadge status={r.status} />
                      </Fact>
                      <Fact label="Query">{r.query}</Fact>
                      <Fact label="Sites" className="sm:col-span-2">
                        <SiteList sites={r.sites} />
                      </Fact>
                      <Fact label="Started">{formatDateTime(r.created_at, timeZone)}</Fact>
                      <Fact label="Finished">{r.finished_at ? formatDateTime(r.finished_at, timeZone) : 'Not finished'}</Fact>
                      {took && (
                        <Fact label="Duration">
                          <span className="tabular">{took}</span>
                        </Fact>
                      )}
                    </dl>
                  </Panel>
                </div>
                {r.status === 'completed' && r.mentions_saved === 0 && (
                  <Card>
                    <EmptyState compact title="Nothing new was found" description="This search did not save any mentions. Try a broader phrase or include more sites." action={again} />
                  </Card>
                )}
              </div>
            );
          }}
        </QueryState>
      )}
    </>
  );
}
