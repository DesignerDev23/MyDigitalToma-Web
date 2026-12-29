import { isUuid } from '@mdt/api';
import { Banner, Button, Card, EmptyState, Skeleton, SkeletonBlock, StateView } from '@mdt/ui';
import { Columns3, Download, FileDown } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useDownload } from '../../api/files';
import { useEndpoint } from '../../api/hooks';
import { BackLink, Details, Fact, Panel, RunBadge, Waiting } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { errorMessage, normaliseBrand } from '../../lib/errors';
import { formatDateTime, isActiveRun } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { exportColumns, formatInfo, POLL_MS, rowsLabel, useSettledRefresh } from './export-shared';

export default function ExportDetailPage() {
  const { id } = useParams();
  const valid = isUuid(id);
  const write = useCan()('exports.write');
  const timeZone = useTimeZone();
  const job = useEndpoint('exportJob', { id }, { enabled: valid, refetchInterval: (q) => (q.state.data && isActiveRun(q.state.data.status) ? POLL_MS : false) });
  const data = job.data;
  const watched = useMemo(() => (data ? [data] : undefined), [data]);
  useSettledRefresh(watched);
  const title = data ? formatInfo(data.format).name : 'Export';
  useTitle(title);
  const { download, pending } = useDownload();
  const save = () => data && void download(data.id, (files) => files.export(data.id, data.format));

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to="/exports">All exports</BackLink>
      <PageHeader
        eyebrow="Export"
        title={title}
        description={data ? `Requested ${formatDateTime(data.created_at, timeZone)}` : undefined}
        actions={
          data?.status === 'completed' && (
            <Button icon={Download} loading={!!pending} onClick={save}>
              Download
            </Button>
          )
        }
      />
      {!valid ? (
        <Card>
          <StateView
            kind="notFound"
            title="Export not found"
            action={
              <Button asChild variant="secondary">
                <Link to="/exports">Back to exports</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <QueryState
          query={job}
          skeleton={
            <SkeletonBlock label="Loading export" className="flex flex-col gap-6">
              <Skeleton className="h-48 rounded-lg" />
              <Skeleton className="h-32 rounded-lg" />
            </SkeletonBlock>
          }
        >
          {(j) => (
            <div className="flex flex-col gap-6">
              {!!job.error && (
                <Banner tone="warning" action={<Button variant="secondary" size="sm" loading={job.isFetching} onClick={() => void job.refetch()}>Try again</Button>}>
                  {errorMessage(job.error)}
                </Banner>
              )}
              <Panel title="Export details" icon={FileDown} action={<RunBadge status={j.status} />}>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Fact label="Format">{formatInfo(j.format).label}</Fact>
                  <Fact label="Rows">
                    <span className="tabular">{rowsLabel(j)}</span>
                  </Fact>
                  <Fact label="Requested">{formatDateTime(j.created_at, timeZone)}</Fact>
                  <Fact label="Finished">{j.finished_at ? formatDateTime(j.finished_at, timeZone) : isActiveRun(j.status) ? 'In progress' : 'Not recorded'}</Fact>
                </dl>
                {isActiveRun(j.status) && (
                  <div className="mt-5 rounded-lg bg-subtle p-4">
                    <Waiting stages={['Gathering mentions', 'Building your file']} />
                    <p className="mt-2 text-label text-fg-muted">This page updates by itself when the file is ready.</p>
                  </div>
                )}
                {j.status === 'failed' && (
                  <Banner
                    tone="error"
                    className="mt-5"
                    title="This export could not be created"
                    action={
                      write && (
                        <Button asChild variant="secondary">
                          <Link to="/exports">Create another export</Link>
                        </Button>
                      )
                    }
                  >
                    Please try again.
                    <Details text={j.error_message && normaliseBrand(j.error_message)} />
                  </Banner>
                )}
                {j.status === 'completed' && j.row_count === 0 && (
                  <EmptyState
                    compact
                    title="This export has no rows"
                    description="No mentions matched when this file was made."
                    action={
                      <Button asChild variant="secondary">
                        <Link to="/mentions">Check mentions</Link>
                      </Button>
                    }
                  />
                )}
              </Panel>
              <Panel title="Columns" icon={Columns3} description="Each row is one mention. An export holds up to 5,000 mentions.">
                <ul className="flex flex-wrap gap-2">
                  {exportColumns.map((c) => (
                    <li key={c} className="rounded-full bg-subtle px-3 py-1 text-label text-fg-soft">
                      {c}
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          )}
        </QueryState>
      )}
    </div>
  );
}
