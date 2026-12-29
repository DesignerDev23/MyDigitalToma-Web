import { isUuid, type Report } from '@mdt/api';
import { Banner, Button, Card, cn, EmptyState, FilePreview, IconTile, ListSkeleton, SentimentChip, Skeleton, SkeletonBlock, sourceInfo, StateView } from '@mdt/ui';
import { Download, FileText, MessageSquareText } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useDownload, usePdfPreview } from '../../api/files';
import { useEndpoint } from '../../api/hooks';
import { BackLink, Details, Fact, Panel, RunBadge, TextLink } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { errorMessage, normaliseBrand } from '../../lib/errors';
import { formatDateTime, mentionDate, mentionTitle, sourceLabel } from '../../lib/labels';
import { mentionsLink } from '../../lib/mention-filters';
import { useCan } from '../../permissions/gate';
import { isPreparing, monthKey, monthLabel, periodRange, POLL_MS, reportPeriod, reportTitle, triggerLabel } from './report-shared';

function PeriodMentions({ report, timeZone }: { report: Report; timeZone: string }) {
  const range = periodRange(report);
  const mentions = useEndpoint('mentions', { query: { ...range, limit: 10 } });
  const month = monthLabel(monthKey(report.period_start));
  return (
    <Panel title={`Mentions from ${month}`} icon={MessageSquareText} description="The latest mentions from this report's period." action={<TextLink to={mentionsLink(range)}>See all</TextLink>}>
      <QueryState
        query={mentions}
        compact
        skeleton={
          <SkeletonBlock label="Loading mentions">
            <ListSkeleton rows={4} />
          </SkeletonBlock>
        }
      >
        {(page) =>
          page.items.length === 0 ? (
            <EmptyState
              compact
              icon={MessageSquareText}
              title="No mentions from this period"
              description="Nothing was recorded for these dates, or older mentions are no longer kept."
              action={
                <Button asChild variant="secondary">
                  <Link to="/mentions">Browse all mentions</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y">
              {page.items.map((m) => (
                <li key={m.id} className={cn(m.relevant === false && 'opacity-60')}>
                  <Link to={`/mentions/${m.id}`} className="py-row group flex flex-wrap items-start gap-3 rounded-sm sm:flex-nowrap">
                    <IconTile icon={sourceInfo(m.source).icon} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-medium break-words text-fg group-hover:text-accent-text group-hover:underline">{mentionTitle(m)}</p>
                      <p className="mt-0.5 text-label text-fg-muted">
                        {sourceLabel(m.source)} · <time dateTime={mentionDate(m)}>{formatDateTime(mentionDate(m), timeZone)}</time>
                        {m.relevant === false && ' · Not relevant'}
                      </p>
                    </div>
                    <SentimentChip sentiment={m.sentiment} />
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </Panel>
  );
}

export default function ReportDetailPage() {
  const { id } = useParams();
  const valid = isUuid(id);
  const can = useCan();
  const timeZone = useTimeZone();
  const report = useEndpoint('report', { id }, { enabled: valid, refetchInterval: (q) => (q.state.data && isPreparing(q.state.data) ? POLL_MS : false) });
  const data = report.data;
  const title = data ? reportTitle(data) : 'Report';
  useTitle(title);
  const ready = data?.status === 'completed';
  const preview = usePdfPreview(`report:${id}`, valid && ready, (files, signal) => files.report(id ?? '', signal));
  const { download, pending } = useDownload();

  const save = () => {
    if (!data) return;
    const loaded = preview.file;
    void download(data.id, (files) => (loaded ? Promise.resolve(loaded) : files.report(data.id)));
  };

  return (
    <>
      <BackLink to="/reports">All reports</BackLink>
      <PageHeader
        eyebrow="Monthly report"
        title={title}
        description={data ? reportPeriod(data) : undefined}
        actions={
          ready && (
            <Button icon={Download} loading={!!pending} onClick={save}>
              Download PDF
            </Button>
          )
        }
      />
      {!valid ? (
        <Card>
          <StateView
            kind="notFound"
            title="Report not found"
            action={
              <Button asChild variant="secondary">
                <Link to="/reports">Back to reports</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <QueryState
          query={report}
          skeleton={
            <SkeletonBlock label="Loading report" className="flex flex-col gap-6">
              <Skeleton className="h-36 rounded-lg" />
              <Skeleton className="h-96 rounded-lg" />
            </SkeletonBlock>
          }
        >
          {(r) => (
            <div className="flex flex-col gap-6">
              {!!report.error && (
                <Banner tone="warning" action={<Button variant="secondary" size="sm" loading={report.isFetching} onClick={() => void report.refetch()}>Try again</Button>}>
                  {errorMessage(report.error)}
                </Banner>
              )}
              <Panel title="Report details" icon={FileText} action={<RunBadge status={r.status} />}>
                <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Fact label="Period">{reportPeriod(r)}</Fact>
                  <Fact label="How it was made">{triggerLabel(r.trigger)}</Fact>
                  <Fact label="Requested">{formatDateTime(r.created_at, timeZone)}</Fact>
                  <Fact label="Finished">{r.finished_at ? formatDateTime(r.finished_at, timeZone) : isPreparing(r) ? 'In progress' : 'Not recorded'}</Fact>
                  <Fact label="Emailed">{r.delivered_at ? formatDateTime(r.delivered_at, timeZone) : 'Not emailed'}</Fact>
                </dl>
                {r.status === 'failed' && (
                  <Banner
                    tone="error"
                    className="mt-5"
                    title="This report could not be created"
                    action={
                      can('reports.write') && (
                        <Button asChild variant="secondary">
                          <Link to="/reports">Create another report</Link>
                        </Button>
                      )
                    }
                  >
                    Try creating the report again.
                    <Details text={r.error_message && normaliseBrand(r.error_message)} />
                  </Banner>
                )}
              </Panel>

              <section aria-labelledby="report-preview" className="flex flex-col gap-3">
                <h2 id="report-preview" className="text-section">
                  Preview
                </h2>
                <FilePreview
                  name={preview.file?.filename ?? `${reportTitle(r)}.pdf`}
                  src={preview.url}
                  status={preview.error ? 'failed' : preview.loading ? 'generating' : r.status}
                  error={preview.error ? errorMessage(preview.error) : r.status === 'failed' ? 'The report could not be created.' : undefined}
                  onRetry={preview.error ? preview.retry : undefined}
                  onDownload={save}
                  downloading={!!pending}
                />
              </section>

              {can('mentions.read') && <PeriodMentions report={r} timeZone={timeZone} />}
            </div>
          )}
        </QueryState>
      )}
    </>
  );
}
