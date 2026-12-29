import { zodResolver } from '@hookform/resolvers/zod';
import type { Report } from '@mdt/api';
import { Badge, Banner, Button, Card, EmptyState, Field, IconTile, Select, Skeleton, SkeletonBlock, Spinner, Switch, useToast } from '@mdt/ui';
import { CalendarClock, Download, FilePlus2, FileText, FileX } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { useAction, useInvalidate, useSetCached, useTimeZone } from '../../api/actions';
import { useDownload } from '../../api/files';
import { useEndpoint } from '../../api/hooks';
import { CardsLoading, Details, Panel, RunBadge, TextLink, Waiting } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { errorMessage, normaliseBrand } from '../../lib/errors';
import { formatDateTime, plural } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';
import { currentMonth, isPreparing, monthKey, monthLabel, POLL_MS, recentMonths, reportPeriod, reportTitle, triggerLabel } from './report-shared';

const schema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a month')
    .refine((v) => v <= currentMonth(), 'Choose this month or an earlier one'),
});
type Values = z.infer<typeof schema>;

const stages = ['Gathering mentions for the month', 'Summarising coverage', 'Laying out your PDF', 'Almost there'];

function CreateReport({ reports }: { reports: Report[] }) {
  const toast = useToast();
  const setCached = useSetCached();
  const refresh = useInvalidate();
  const [result, setResult] = useState<Report | null>(null);
  const months = useMemo(() => recentMonths(), []);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { month: months[0] ?? currentMonth() } });
  const month = useWatch({ control: form.control, name: 'month' });
  const create = useAction('createReport', {
    invalidates: ['reports', 'report'],
    inline: true,
    success: (r) => (r.status === 'failed' ? undefined : r.status === 'completed' ? `${reportTitle(r)} is ready` : `${reportTitle(r)} is being prepared`),
    onSuccess: (r) => {
      setResult(r);
      setCached('reports', (list) => [r, ...list.filter((x) => x.id !== r.id)]);
      if (r.status === 'failed') toast.error('The report could not be created', 'Please try again.');
    },
  });
  const latest = result ? (reports.find((r) => r.id === result.id) ?? result) : null;
  const existing = reports.find((r) => monthKey(r.period_start) === month && r.status === 'completed');

  const submit = form.handleSubmit(async (v) => {
    if (create.pending) return;
    setResult(null);
    if (!(await create.run({ body: { month: v.month } }))) void refresh('reports');
  });

  return (
    <Panel title="Create a report" icon={FilePlus2} description="Build a PDF summary of your coverage for one month.">
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {create.message && <Banner tone="error">{create.message}</Banner>}
        {latest?.status === 'failed' && (
          <Banner tone="error" title={`${reportTitle(latest)} could not be created`} onDismiss={() => setResult(null)}>
            Please try again in a moment.
            <Details text={latest.error_message && normaliseBrand(latest.error_message)} />
          </Banner>
        )}
        {latest?.status === 'completed' && (
          <Banner tone="success" title={`${reportTitle(latest)} is ready`} onDismiss={() => setResult(null)} action={<TextLink to={`/reports/${latest.id}`}>Open report</TextLink>} />
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Month" error={form.formState.errors.month?.message} className="sm:flex-1">
            <Controller
              control={form.control}
              name="month"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={create.pending}
                  options={months.map((m, i) => ({ value: m, label: i === 0 ? `${monthLabel(m)} (this month)` : monthLabel(m) }))}
                />
              )}
            />
          </Field>
          <Button type="submit" icon={FilePlus2} loading={create.pending} loadingLabel="Creating">
            Create report
          </Button>
        </div>
        {month === months[0] && <p className="text-label text-fg-muted">A report for this month covers the days so far.</p>}
        {existing && !create.pending && existing.id !== latest?.id && (
          <p className="text-label text-fg-soft">
            You already have a report for {monthLabel(month)}.{' '}
            <Link to={`/reports/${existing.id}`} className="font-medium text-accent-text hover:underline">
              Open it
            </Link>
          </p>
        )}
        {create.pending && (
          <div className="rounded-lg bg-subtle p-4">
            <Waiting stages={stages} every={5000} />
          </div>
        )}
      </form>
    </Panel>
  );
}

/** Shows the schedule only when it reads as plain language. */
function readableSchedule(schedule: string | null) {
  const text = schedule?.trim();
  if (!text || !/[a-z]{3}/i.test(text) || text.includes('*')) return null;
  const clean = normaliseBrand(text.replaceAll('_', ' '));
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function AutomaticReports() {
  const settings = useEndpoint('reportSettings');
  const edit = useCan()('org.update');
  const setCached = useSetCached();
  const save = useAction('updateReportSettings', {
    invalidates: ['reportSettings', 'organization'],
    success: (s) => `Automatic reports turned ${s.autoMonthlyReports ? 'on' : 'off'}`,
    onSuccess: (s) => setCached('reportSettings', () => s),
  });
  return (
    <Panel title="Automatic reports" icon={CalendarClock} description="Automatic monthly reports are emailed to workspace owners and admins.">
      <QueryState
        query={settings}
        compact
        skeleton={
          <SkeletonBlock label="Loading report settings" className="flex flex-col gap-3">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="w-1/2" />
          </SkeletonBlock>
        }
      >
        {(s) => {
          const schedule = readableSchedule(s.schedule);
          return (
            <div className="flex flex-col gap-4">
              {!s.platformEnabled && (
                <Banner tone="warning" title="Automatic reports are paused">
                  Automatic monthly reports are paused across MyDigitalToma for now. Your setting is kept, and you can still create reports yourself.
                </Banner>
              )}
              {edit ? (
                <Switch
                  label="Send a report every month"
                  description={schedule ?? 'A report is prepared for each month automatically.'}
                  checked={s.autoMonthlyReports}
                  loading={save.pending}
                  onCheckedChange={(autoMonthlyReports) => void save.run({ body: { autoMonthlyReports } })}
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-fg">Monthly reports</span>
                    <Badge tone={s.autoMonthlyReports ? 'positive' : 'pending'}>{s.autoMonthlyReports ? 'On' : 'Off'}</Badge>
                  </div>
                  {schedule && <p className="text-label text-fg-soft">{schedule}</p>}
                  <p className="text-label text-fg-muted">Only workspace owners and admins can change this.</p>
                </div>
              )}
            </div>
          );
        }}
      </QueryState>
    </Panel>
  );
}

function ReportCard({ report, timeZone, downloading, busy, onDownload }: { report: Report; timeZone: string; downloading: boolean; busy: boolean; onDownload: () => void }) {
  const preparing = isPreparing(report);
  const failed = report.status === 'failed';
  const title = monthLabel(monthKey(report.period_start));
  return (
    <Card as="article" className="flex h-full min-w-0 flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <IconTile icon={failed ? FileX : FileText} active={!failed} tone={failed ? 'negative' : undefined} />
        <RunBadge status={report.status} />
      </div>
      <div className="min-w-0">
        <h3 className="text-card-title">
          <Link to={`/reports/${report.id}`} className="rounded-sm hover:text-accent-text hover:underline">
            {title}
          </Link>
        </h3>
        <p className="mt-1 text-label text-fg-soft tabular">{reportPeriod(report)}</p>
      </div>
      <div className="flex flex-col gap-1 text-label text-fg-muted">
        <p>{triggerLabel(report.trigger)}</p>
        <p>
          Created{' '}
          <time dateTime={report.created_at} title={formatDateTime(report.created_at, timeZone)}>
            {timeAgo(report.created_at).toLowerCase()}
          </time>
          {report.delivered_at && ` · Emailed ${timeAgo(report.delivered_at).toLowerCase()}`}
        </p>
      </div>
      {preparing && (
        <p className="flex items-center gap-2 rounded-md bg-subtle p-3 text-label text-fg-soft">
          <Spinner size={14} className="text-accent-text" /> Preparing your PDF. This updates by itself.
        </p>
      )}
      {failed && (
        <div className="rounded-md bg-negative-surface p-3 text-label text-fg-body">
          <p>This report could not be created.</p>
          <Details text={report.error_message && normaliseBrand(report.error_message)} />
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <TextLink to={`/reports/${report.id}`}>Open report</TextLink>
        {report.status === 'completed' && (
          <Button variant="secondary" size="sm" icon={Download} loading={downloading} disabled={busy && !downloading} aria-label={`Download ${title} report`} onClick={onDownload}>
            PDF
          </Button>
        )}
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  useTitle('Reports');
  const write = useCan()('reports.write');
  const timeZone = useTimeZone();
  const { download, pending } = useDownload();
  const composer = useRef<HTMLDivElement>(null);
  const reports = useEndpoint('reports', {}, { refetchInterval: (q) => (q.state.data?.some(isPreparing) ? POLL_MS : false) });
  const preparing = reports.data?.filter(isPreparing).length ?? 0;

  const focusComposer = () => {
    composer.current?.scrollIntoView({ block: 'center' });
    composer.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus();
  };

  return (
    <>
      <PageHeader eyebrow="Output" title="Reports" description="Monthly PDF summaries of what was said about your brand." />
      <div className="flex flex-col gap-10">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {write ? (
            <div ref={composer} className="min-w-0">
              <CreateReport reports={reports.data ?? []} />
            </div>
          ) : (
            <Panel title="Create a report" icon={FilePlus2}>
              <p className="text-fg-soft">Your role can view and download reports. An owner, admin or analyst can create new ones.</p>
            </Panel>
          )}
          <AutomaticReports />
        </div>

        <section aria-labelledby="report-gallery" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="report-gallery" className="text-section">
              Your reports
            </h2>
            <p role="status" className="text-label text-fg-muted">
              {preparing > 0 ? `${plural(preparing, 'report')} being prepared` : reports.data ? plural(reports.data.length, 'report') : ''}
            </p>
          </div>
          {!!reports.error && reports.data && (
            <Banner tone="warning" action={<Button variant="secondary" size="sm" loading={reports.isFetching} onClick={() => void reports.refetch()}>Try again</Button>}>
              {errorMessage(reports.error)}
            </Banner>
          )}
          <QueryState query={reports} skeleton={<CardsLoading count={3} className="h-64" />}>
            {(list) =>
              list.length === 0 ? (
                <Card>
                  <EmptyState
                    title="No reports yet"
                    description={write ? 'Choose a month above to create your first report.' : 'Reports created for this workspace will appear here.'}
                    action={
                      write ? (
                        <Button variant="secondary" onClick={focusComposer}>
                          Choose a month
                        </Button>
                      ) : (
                        <Button asChild variant="secondary">
                          <Link to="/mentions">Read mentions</Link>
                        </Button>
                      )
                    }
                  />
                </Card>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((r) => (
                    <li key={r.id} className="min-w-0">
                      <ReportCard report={r} timeZone={timeZone} downloading={pending === r.id} busy={!!pending} onDownload={() => void download(r.id, (files) => files.report(r.id))} />
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryState>
          {reports.data && reports.data.length >= 50 && <p className="text-label text-fg-muted">Showing the latest 50 reports.</p>}
        </section>
      </div>
    </>
  );
}
