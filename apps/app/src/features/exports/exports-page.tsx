import { zodResolver } from '@hookform/resolvers/zod';
import { sentiments, type ExportInput, type ExportJob, type Sentiment } from '@mdt/api';
import { Banner, Button, Card, cn, EmptyState, Field, IconTile, Input, Select, Skeleton, SkeletonBlock, useToast } from '@mdt/ui';
import { Download, FileDown } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { useAction, useCredits, useInvalidate, useSetCached, useTimeZone } from '../../api/actions';
import { useDownload } from '../../api/files';
import { useEndpoint } from '../../api/hooks';
import { Credits, Details, ListLoading, LockedFeature, Panel, PausedNote, RunBadge, TextLink, UpgradeLink, Waiting } from '../../components/kit';
import { ErrorState, PageHeader, QueryState, useTitle } from '../../components/states';
import { errorMessage, normaliseBrand } from '../../lib/errors';
import { formatDateTime, isActiveRun, plural, sentimentOptions, sourceOptions } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { exportColumns, formatInfo, formats, POLL_MS, rowsLabel, useSettledRefresh, type ExportFormat } from './export-shared';

const schema = z.object({
  format: z.enum(['csv', 'xlsx']),
  sentiment: z.union([z.enum(sentiments), z.literal('')]),
  source: z.string().trim().max(40, 'Choose a source'),
  q: z.string().trim().max(200, 'Use 200 characters or fewer'),
});
type Values = z.infer<typeof schema>;

const ALL = '__all';
const formatKeys: ExportFormat[] = ['csv', 'xlsx'];

function Composer({ blocked, remaining, jobs }: { blocked: boolean; remaining: number | undefined; jobs: ExportJob[] }) {
  const toast = useToast();
  const group = useId();
  const setCached = useSetCached();
  const refresh = useInvalidate();
  const [created, setCreated] = useState<ExportJob | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { format: 'csv', sentiment: '', source: '', q: '' } });
  const [format, sentiment, source, q] = useWatch({ control: form.control, name: ['format', 'sentiment', 'source', 'q'] });
  const create = useAction('createExport', {
    invalidates: ['exports', 'usage'],
    inline: true,
    success: (j) => (j.status === 'failed' ? undefined : j.status === 'completed' ? 'Your export is ready' : 'Your export is being prepared'),
    onSuccess: (j) => {
      setCreated(j);
      setCached('exports', (list) => [j, ...list.filter((x) => x.id !== j.id)]);
      if (j.status === 'failed') toast.error('The export could not be created', 'Please try again.');
    },
  });
  const latest = created ? (jobs.find((j) => j.id === created.id) ?? created) : null;
  const disabled = blocked || create.pending;
  const filtered = !!(sentiment || source || q.trim());

  const submit = form.handleSubmit(async (v) => {
    if (blocked || create.pending) return;
    setCreated(null);
    const body: ExportInput = { format: v.format };
    if (v.sentiment) body.sentiment = v.sentiment;
    if (v.source) body.source = v.source;
    if (v.q) body.q = v.q;
    if (!(await create.run({ body }))) void refresh('exports', 'usage');
  });

  return (
    <Panel title="New export" icon={FileDown} description="Download up to 5,000 mentions as a spreadsheet.">
      <form noValidate onSubmit={submit} className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          {create.message && <Banner tone="error">{create.message}</Banner>}
          {latest?.status === 'failed' && (
            <Banner tone="error" title="The export could not be created" onDismiss={() => setCreated(null)}>
              Please try again.
              <Details text={latest.error_message && normaliseBrand(latest.error_message)} />
            </Banner>
          )}
          {latest?.status === 'completed' && (
            <Banner tone="success" title="Your export is ready" onDismiss={() => setCreated(null)} action={<TextLink to={`/exports/${latest.id}`}>Open export</TextLink>}>
              {rowsLabel(latest)}
            </Banner>
          )}
          <fieldset role="radiogroup" aria-labelledby={`${group}-label`} disabled={disabled} className="min-w-0">
            <legend id={`${group}-label`} className="mb-3 text-label font-semibold text-fg">
              File format
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {formatKeys.map((key) => {
                const f = formats[key];
                const checked = format === key;
                return (
                  <label
                    key={key}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus has-disabled:cursor-not-allowed has-disabled:opacity-70',
                      checked ? 'border-accent bg-tint' : 'border-border bg-card hover:bg-hover',
                    )}
                  >
                    <input type="radio" name={`${group}-format`} value={key} checked={checked} onChange={() => form.setValue('format', key)} className="mt-1 size-4 shrink-0 accent-accent" />
                    <IconTile icon={f.icon} active={checked} />
                    <span className="min-w-0">
                      <span className="block font-medium text-fg">{f.label}</span>
                      <span className="block text-label text-fg-soft">{f.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3">
            <legend className="mb-3 text-label font-semibold text-fg">Which mentions</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Sentiment">
                <Controller
                  control={form.control}
                  name="sentiment"
                  render={({ field }) => (
                    <Select
                      value={field.value || ALL}
                      onValueChange={(v) => field.onChange(v === ALL ? '' : (v as Sentiment))}
                      disabled={disabled}
                      options={[{ value: ALL, label: 'Any sentiment' }, ...sentimentOptions]}
                    />
                  )}
                />
              </Field>
              <Field label="Source" error={form.formState.errors.source?.message}>
                <Controller
                  control={form.control}
                  name="source"
                  render={({ field }) => (
                    <Select
                      value={field.value || ALL}
                      onValueChange={(v) => field.onChange(v === ALL ? '' : v)}
                      disabled={disabled}
                      options={[{ value: ALL, label: 'All sources' }, ...sourceOptions]}
                    />
                  )}
                />
              </Field>
            </div>
            <Field label="Search text" optional hint="Only mentions containing these words are included." error={form.formState.errors.q?.message}>
              <Input maxLength={200} autoComplete="off" {...form.register('q')} />
            </Field>
            {filtered && (
              <Button
                variant="link"
                size="sm"
                className="self-start"
                onClick={() => {
                  form.setValue('sentiment', '');
                  form.setValue('source', '');
                  form.setValue('q', '');
                  form.clearErrors();
                }}
              >
                Clear filters
              </Button>
            )}
          </fieldset>

          {create.pending && (
            <div className="rounded-lg bg-subtle p-4">
              <Waiting stages={['Gathering mentions', 'Building your file', 'Almost there']} />
            </div>
          )}
          <Button type="submit" icon={FileDown} loading={create.pending} loadingLabel="Preparing" disabled={blocked} className="self-start">
            Create export
          </Button>
        </div>
        <div className="flex flex-col gap-3 self-start rounded-lg bg-subtle p-4">
          <p className="font-display text-section text-fg tabular">{remaining === undefined ? '–' : `${plural(remaining, 'export')} left`}</p>
          <Credits metric="exports" label="Exports this month" />
          <p className="text-label text-fg-muted">Each export uses one credit.</p>
          <details className="text-label text-fg-soft">
            <summary className="min-h-8 cursor-pointer py-1.5 font-medium text-fg">Columns included</summary>
            <p className="pt-1">{exportColumns.join(', ')}.</p>
          </details>
        </div>
      </form>
    </Panel>
  );
}

export default function ExportsPage() {
  useTitle('Exports');
  const write = useCan()('exports.write');
  const paused = useMonitoringPaused();
  const timeZone = useTimeZone();
  const credits = useCredits('exports');
  const { download, pending } = useDownload();
  const composer = useRef<HTMLDivElement>(null);
  const jobs = useEndpoint('exports', {}, { refetchInterval: (q) => (q.state.data?.some((j) => isActiveRun(j.status)) ? POLL_MS : false) });
  useSettledRefresh(jobs.data);
  const checking = credits.usage.isPending;
  const blocked = paused || credits.exhausted;
  const canCompose = write && !credits.locked && !checking;
  const preparing = jobs.data?.filter((j) => isActiveRun(j.status)).length ?? 0;

  const focusComposer = () => {
    composer.current?.scrollIntoView({ block: 'center' });
    composer.current?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus();
  };

  return (
    <>
      <PageHeader eyebrow="Output" title="Exports" description="Take your mentions into a spreadsheet for your own analysis." />
      {paused && <PausedNote>Monitoring is paused. Past exports can still be downloaded, but new ones cannot be created.</PausedNote>}
      <div className="flex flex-col gap-10">
        {credits.locked ? (
          <LockedFeature title="Exports are not in your plan" description="Upgrade your plan or add an export pack to download mentions as CSV or Excel files." />
        ) : checking ? (
          <SkeletonBlock label="Loading export options" className="depth-card p-surface flex flex-col gap-4 rounded-lg">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-20 rounded-lg" />
            <Skeleton className="h-10 w-36" />
          </SkeletonBlock>
        ) : (
          <div ref={composer} className="flex flex-col gap-4">
            {!!credits.usage.error && !credits.usage.data && <ErrorState compact error={credits.usage.error} onRetry={() => void credits.usage.refetch()} retrying={credits.usage.isFetching} />}
            {credits.exhausted && write && (
              <Banner
                tone="warning"
                title="No exports left this month"
                action={
                  <UpgradeLink to="/billing/addons" variant="secondary">
                    Get more
                  </UpgradeLink>
                }
              >
                Credits reset at the start of next month.
              </Banner>
            )}
            {write ? (
              <Composer blocked={blocked} remaining={credits.remaining} jobs={jobs.data ?? []} />
            ) : (
              <Panel title="Export allowance">
                <div className="flex flex-col gap-3">
                  <Credits metric="exports" label="Exports this month" />
                  <p className="text-label text-fg-muted">An owner, admin or analyst can create new exports. You can download past ones.</p>
                </div>
              </Panel>
            )}
          </div>
        )}

        {!(credits.locked && jobs.data?.length === 0) && (
          <section aria-labelledby="export-history" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="export-history" className="text-section">
                History
              </h2>
              <p role="status" className="text-label text-fg-muted">
                {preparing > 0 ? `${plural(preparing, 'export')} being prepared` : ''}
              </p>
            </div>
            {!!jobs.error && jobs.data && (
              <Banner tone="warning" action={<Button variant="secondary" size="sm" loading={jobs.isFetching} onClick={() => void jobs.refetch()}>Try again</Button>}>
                {errorMessage(jobs.error)}
              </Banner>
            )}
            <QueryState query={jobs} skeleton={<ListLoading label="Loading exports" />}>
              {(list) =>
                list.length === 0 ? (
                  <Card>
                    <EmptyState
                      title="No exports yet"
                      description={canCompose ? 'Choose a format above to create your first export.' : 'Exports created for this workspace will be kept here.'}
                      action={
                        canCompose && !blocked ? (
                          <Button variant="secondary" onClick={focusComposer}>
                            Choose a format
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
                  <ul className="depth-card divide-y overflow-hidden rounded-lg">
                    {list.map((j) => {
                      const f = formatInfo(j.format);
                      const when = formatDateTime(j.created_at, timeZone);
                      return (
                        <li key={j.id} className="px-surface py-row flex flex-wrap items-center gap-x-4 gap-y-3">
                          <IconTile icon={f.icon} active={j.status === 'completed'} />
                          <div className="min-w-0 flex-1 basis-48">
                            <Link to={`/exports/${j.id}`} className="rounded-sm font-medium text-fg hover:text-accent-text hover:underline">
                              {f.name}
                            </Link>
                            <p className="text-label text-fg-muted tabular">
                              <time dateTime={j.created_at}>{when}</time> · {rowsLabel(j)}
                            </p>
                            {j.status === 'failed' && <Details text={j.error_message && normaliseBrand(j.error_message)} />}
                          </div>
                          <RunBadge status={j.status} />
                          {j.status === 'completed' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={Download}
                              loading={pending === j.id}
                              disabled={!!pending && pending !== j.id}
                              aria-label={`Download ${f.name} from ${when}`}
                              onClick={() => void download(j.id, (files) => files.export(j.id, j.format))}
                            >
                              Download
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )
              }
            </QueryState>
            {jobs.data && jobs.data.length >= 50 && <p className="text-label text-fg-muted">Showing the latest 50 exports.</p>}
          </section>
        )}
      </div>
    </>
  );
}
