import { accuracyLanguages, accuracySentiments, type AccuracyLanguage, type AccuracyMetrics, type Score } from '@mdt/api/platform';
import { Badge, Banner, Button, cn, DataTable, ListSkeleton, Select, SentimentChip, SkeletonBlock, StateView, TabPanel, Tabs } from '@mdt/ui';
import { BarListChart, DonutChart, MultiLineChart, summarise } from '@mdt/ui/app';
import { Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useEndpoint, type Row } from '../../api/hooks';
import { AdminTable, useListParams } from '../../components/admin-table';
import { useDialog, type FieldSpec } from '../../components/form';
import { Cell, DetailDrawer, Facts, FilterSelect, ListLoading, OpenButton, Panel, RowMenu, Section, Status, TextLink, useTab, YesNo } from '../../components/kit';
import { Page, PageSkeleton, QueryState } from '../../components/states';
import { date, formatNumber, formatUsd, isRunning, label, plural, ratio, when } from '../../lib/format';
import { languageOptions, sentimentOptions } from '../../lib/options';
import { useCan } from '../../permissions/gate';

export function AnalysisPage() {
  const analysis = useEndpoint('analysis');
  const access = useCan();
  return (
    <Page title="Analysis" description="AI analysis across all mentions." actions={<TextLink to="/ai/accuracy">Accuracy</TextLink>}>
      <QueryState query={analysis} skeleton={<PageSkeleton />}>
        {(a) => {
          const statuses = ['pending', 'analyzed', 'unanalysed', 'skipped'].map((s) => ({ key: s, label: label(s), value: a.byStatus.find((x) => x.status === s)?.count ?? 0 }));
          return (
            <>
              {!a.configured && <Banner tone="warning" title="AI is not configured">The OpenAI key is missing on the server.</Banner>}
              {a.configured && !a.enabled && <Banner tone="warning" title="Analysis is turned off" action={access.call('updateSettings') ? <TextLink to="/system/settings">Platform settings</TextLink> : undefined}>Mentions are not being analysed.</Banner>}
              <div className="grid gap-4 xl:grid-cols-2">
                <Panel title="Models">
                  <Facts items={[['Configured', <YesNo key="c" value={a.configured} />], ['Enabled', <YesNo key="e" value={a.enabled} yes="On" no="Off" />], ['Analysis', a.models.analysis], ['Briefing', a.models.briefing], ['Search', a.models.search]]} />
                </Panel>
                <DonutChart title="Mentions by analysis status" data={statuses} summary={summarise('Mentions by analysis status', statuses)} />
              </div>
              <Section title="Recent errors">
                <DataTable
                  caption="Recent analysis errors"
                  rows={a.recentErrors.map((e, i) => ({ ...e, key: String(i) }))}
                  rowKey={(e) => e.key}
                  empty={<StateView kind="empty" compact title="No recent errors" description="Analysis is running cleanly." />}
                  columns={[
                    { id: 'e', header: 'Error', cell: (e) => <span className="break-words">{e.error ?? 'Unknown error'}</span> },
                    { id: 'c', header: 'Count', align: 'right', cell: (e) => formatNumber(e.count) },
                    { id: 'l', header: 'Last seen', hideBelow: 'md', cell: (e) => when(e.last_seen) },
                  ]}
                />
              </Section>
            </>
          );
        }}
      </QueryState>
    </Page>
  );
}

function Confusion({ score }: { score: Score }) {
  const rows = [...new Set([...accuracySentiments, ...Object.keys(score.confusion)])];
  const cols = [...new Set([...accuracySentiments, ...Object.values(score.confusion).flatMap((r) => Object.keys(r))])];
  const max = Math.max(1, ...Object.values(score.confusion).flatMap((r) => Object.values(r)));
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-center text-label">
        <caption className="mb-2 text-left text-fg-muted">Rows are expected sentiment, columns are predicted.</caption>
        <thead>
          <tr>
            <td />
            {cols.map((c) => <th key={c} scope="col" className="px-2 py-1 font-semibold text-fg-soft">{label(c)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row" className="px-2 text-left font-semibold text-fg-soft">{label(r)}</th>
              {cols.map((c) => {
                const n = score.confusion[r]?.[c] ?? 0;
                const tone = r === c ? 'var(--positive)' : 'var(--negative)';
                return (
                  <td key={c} className="h-10 min-w-16 rounded-sm font-semibold tabular text-fg" style={{ background: n ? `color-mix(in srgb, ${tone} ${Math.round(10 + (n / max) * 25)}%, var(--card))` : 'var(--subtle)' }}>
                    {formatNumber(n)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Metrics({ metrics }: { metrics: AccuracyMetrics }) {
  const [scope, setScope] = useState('overall');
  const score = scope === 'overall' ? metrics.overall : metrics.byLanguage[scope];
  if (!metrics.overall || !score) return <p className="text-fg-muted">Scores appear when the run finishes.</p>;
  return (
    <div className="flex flex-col gap-4">
      <Select label="Score for" className="w-56" value={scope} onValueChange={setScope} options={[{ value: 'overall', label: 'Overall' }, ...Object.keys(metrics.byLanguage).map((l) => ({ value: l, label: label(l) }))]} />
      <Facts
        className="grid-cols-2 lg:grid-cols-4"
        items={[
          ['Sentiment accuracy', ratio(score.sentimentAccuracy)],
          ['Sentiment macro F1', ratio(score.sentimentMacroF1)],
          ['Language accuracy', ratio(score.languageAccuracy)],
          ['Relevance accuracy', ratio(score.relevanceAccuracy)],
          ['Samples', formatNumber(score.samples)],
          ['Scored', formatNumber(score.scored)],
          ['Errors', formatNumber(score.errors)],
        ]}
      />
      <DataTable
        caption="Scores per sentiment"
        rows={Object.entries(score.perSentiment).map(([key, v]) => ({ key, ...v }))}
        rowKey={(r) => r.key}
        columns={[
          { id: 's', header: 'Sentiment', cell: (r) => <SentimentChip sentiment={r.key} /> },
          { id: 'n', header: 'Support', align: 'right', hideBelow: 'md', cell: (r) => formatNumber(r.support) },
          { id: 'p', header: 'Precision', align: 'right', cell: (r) => ratio(r.precision) },
          { id: 'r', header: 'Recall', align: 'right', cell: (r) => ratio(r.recall) },
          { id: 'f', header: 'F1', align: 'right', cell: (r) => ratio(r.f1) },
        ]}
      />
      <Confusion score={score} />
    </div>
  );
}

function Summary() {
  const summary = useEndpoint('accuracySummary');
  return (
    <QueryState query={summary} skeleton={<PageSkeleton />}>
      {(s) => {
        const trend = [...s.trend].reverse().map((t) => ({
          key: t.id,
          label: date(t.finished_at),
          values: { sentiment: Math.round((t.metrics.overall?.sentimentAccuracy ?? 0) * 100), language: Math.round((t.metrics.overall?.languageAccuracy ?? 0) * 100), relevance: Math.round((t.metrics.overall?.relevanceAccuracy ?? 0) * 100) },
        }));
        const fields = s.customerCorrectionsLast30Days.byField.map((f) => ({ key: f.field, label: label(f.field), value: f.count }));
        return (
          <div className="flex flex-col gap-5">
            {!s.configured && <Banner tone="warning" title="AI is not configured">Accuracy runs need an OpenAI key on the server.</Banner>}
            <Panel title="Latest run" description={s.latest ? `${s.latest.model ?? s.model} · ${when(s.latest.finished_at)}` : `Model: ${s.model ?? '—'}`}>
              {s.latest ? <Metrics metrics={s.latest.metrics} /> : <StateView kind="empty" compact title="No completed runs" description="Start a run from the Runs tab." />}
            </Panel>
            <div className="grid gap-4 xl:grid-cols-2">
              <MultiLineChart title="Accuracy trend" description="Percent" data={trend} series={[{ key: 'sentiment', label: 'Sentiment' }, { key: 'language', label: 'Language' }, { key: 'relevance', label: 'Relevance' }]} summary={`Accuracy across the last ${trend.length} runs.`} />
              <BarListChart title="Customer corrections" description="Last 30 days" valueLabel="Corrections" data={fields} summary={summarise('Customer corrections', fields)} />
            </div>
            <Section title="Sentiment corrections">
              <DataTable
                caption="Sentiment corrections"
                rows={s.customerCorrectionsLast30Days.sentimentShifts}
                rowKey={(r) => `${r.previous_value}-${r.new_value}`}
                columns={[{ id: 'p', header: 'From', cell: (r) => <SentimentChip sentiment={r.previous_value} /> }, { id: 'n', header: 'To', cell: (r) => <SentimentChip sentiment={r.new_value} /> }, { id: 'c', header: 'Count', align: 'right', cell: (r) => formatNumber(r.count) }]}
              />
            </Section>
          </div>
        );
      }}
    </QueryState>
  );
}

type Sample = Row<'samples'>;
const sampleFields = (s?: Sample): FieldSpec[] => [
  { name: 'language', label: 'Language', kind: 'select', options: languageOptions, initial: s?.language ?? 'en' },
  { name: 'keyword', label: 'Keyword', initial: s?.keyword },
  { name: 'text', label: 'Text', kind: 'textarea', initial: s?.text },
  { name: 'expectedSentiment', label: 'Expected sentiment', kind: 'select', options: sentimentOptions, initial: s?.expected_sentiment ?? 'neutral', wide: true },
  { name: 'expectedRelevant', label: 'Relevant to the keyword', kind: 'switch', initial: s?.expected_relevant ?? true },
  { name: 'enabled', label: 'Enabled', kind: 'switch', initial: s?.enabled ?? true },
];

function Samples() {
  const access = useCan();
  const dialog = useDialog();
  const params = useListParams();
  const raw = params.get('language');
  const language = accuracyLanguages.includes(raw as AccuracyLanguage) ? (raw as AccuracyLanguage) : undefined;
  const editable = access.call('createSample');
  return (
    <>
      <AdminTable
        endpoint="samples"
        caption="Accuracy samples"
        extra={{ language }}
        empty="No samples"
        filters={<FilterSelect className="w-full sm:w-52" label="Language" all="All languages" value={language} onChange={(v) => params.set({ language: v })} options={languageOptions} />}
        toolbar={editable && <Button size="sm" icon={Plus} onClick={() => dialog.open({ endpoint: 'createSample', title: 'New sample', fields: sampleFields(), submit: 'Create sample', success: 'Sample created', invalidates: ['samples'] })}>New sample</Button>}
        columns={[
          { id: 'text', header: 'Sample', className: 'max-w-md', cell: (s) => <Cell main={<span className="line-clamp-2 font-normal">{s.text}</span>} sub={`${s.code ?? ''} · ${s.keyword}`} /> },
          { id: 'lang', header: 'Language', hideBelow: 'md', cell: (s) => label(s.language) },
          { id: 'sent', header: 'Expected', cell: (s) => <span className="flex flex-wrap gap-1"><SentimentChip sentiment={s.expected_sentiment} />{!s.expected_relevant && <Badge>Not relevant</Badge>}</span> },
          { id: 'on', header: 'Status', hideBelow: 'md', cell: (s) => <span className="flex flex-wrap gap-1"><YesNo value={s.enabled} yes="On" no="Off" />{s.builtin && <Badge tone="info">Built-in</Badge>}</span> },
          {
            id: 'a',
            header: 'Actions',
            align: 'right',
            cell: (s) =>
              editable && (
                <RowMenu
                  label={s.code ?? s.keyword}
                  items={[
                    { label: 'Edit', icon: Pencil, onSelect: () => dialog.open({ endpoint: 'updateSample', id: s.id, title: 'Edit sample', changedOnly: true, fields: sampleFields(s), submit: 'Save sample', success: 'Sample updated', invalidates: ['samples'] }) },
                    !(s.builtin && !s.enabled) && { label: s.builtin ? 'Disable' : 'Delete', icon: Trash2, danger: true, onSelect: () => dialog.open({ endpoint: 'deleteSample', id: s.id, title: s.builtin ? 'Disable this sample?' : 'Delete this sample?', description: s.builtin ? 'Built-in samples are disabled instead of deleted.' : 'The sample is permanently deleted.', submit: s.builtin ? 'Disable' : 'Delete', destructive: true, success: s.builtin ? 'Sample disabled' : 'Sample deleted', invalidates: ['samples'] }) },
                  ]}
                />
              ),
          },
        ]}
      />
      {dialog.element}
    </>
  );
}

export function aiCalls(samples: Array<Pick<Sample, 'language' | 'enabled'>>, languages: string[], max: number) {
  if (!Number.isFinite(max) || max <= 0) return 0;
  return languages.reduce((sum, l) => sum + Math.min(max, samples.filter((s) => s.enabled && s.language === l).length), 0);
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-label tabular text-fg-soft">{formatNumber(done)} / {formatNumber(total)} processed</span>
      <div role="progressbar" aria-label="Run progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="h-2 overflow-hidden rounded-full bg-track">
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

function RunDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const run = useEndpoint('accuracyRun', { id }, { refetchInterval: (q) => (isRunning(q.state.data?.status) ? 5000 : false) });
  return (
    <DetailDrawer open onClose={onClose} title="Accuracy run" wide>
      <QueryState query={run} compact skeleton={<SkeletonBlock><ListSkeleton rows={4} /></SkeletonBlock>}>
        {(r) => (
          <>
            <Facts items={[['Status', <Status key="s" value={r.status} />], ['Model', r.model], ['Languages', r.languages.map(label).join(', ')], ['Max per language', formatNumber(r.max_per_language)], ['Estimated cost', formatUsd(r.estimated_cost_usd_micros)], ['Started', when(r.started_at)], ['Finished', when(r.finished_at)]]} />
            {isRunning(r.status) && <Progress done={r.processed_count} total={r.sample_count} />}
            {r.error_message && <Banner tone="error">{r.error_message}</Banner>}
            {!isRunning(r.status) && <Metrics metrics={r.metrics} />}
            <div>
              <h3 className="mb-2 font-semibold text-fg">Results</h3>
              <ul className="divide-y">
                {r.results.map((x) => {
                  const miss = !x.error_message && (x.expected_language !== x.predicted_language || x.expected_relevant !== x.predicted_relevant || (x.expected_relevant && x.expected_sentiment !== x.predicted_sentiment));
                  return (
                    <li key={x.id} className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-fg">{x.sample_code}</span>
                        <Badge tone={x.error_message ? 'negative' : miss ? 'warning' : 'positive'}>{x.error_message ? 'Error' : miss ? 'Mismatch' : 'Match'}</Badge>
                      </div>
                      {x.sample_text && <p className="mt-1 text-label break-words text-fg-soft">{x.sample_text}</p>}
                      {x.error_message ? (
                        <p className="mt-1 text-label text-negative">{x.error_message}</p>
                      ) : (
                        <p className="mt-1 flex flex-wrap gap-x-4 text-label text-fg-muted">
                          {([['Language', x.expected_language, x.predicted_language], ['Sentiment', x.expected_sentiment, x.predicted_sentiment], ['Relevant', x.expected_relevant ? 'yes' : 'no', x.predicted_relevant === null ? null : x.predicted_relevant ? 'yes' : 'no']] as const).map(([k, e, p]) => (
                            <span key={k} className={cn(e !== p && 'font-semibold text-warning')}>{k}: {label(e)} → {label(p)}</span>
                          ))}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}
      </QueryState>
    </DetailDrawer>
  );
}

function Runs() {
  const access = useCan();
  const dialog = useDialog();
  const [open, setOpen] = useState<string | null>(null);
  const runs = useEndpoint('accuracyRuns', {}, { refetchInterval: (q) => (q.state.data?.some((r) => isRunning(r.status)) ? 5000 : false) });
  const editable = access.call('startAccuracyRun');
  const samples = useEndpoint('samples', {}, { enabled: editable });
  const busy = runs.data?.some((r) => isRunning(r.status));
  const start = () =>
    dialog.open({
      endpoint: 'startAccuracyRun',
      title: 'Start an accuracy run',
      fields: [{ name: 'languages', label: 'Languages', kind: 'multi', options: languageOptions, initial: [...accuracyLanguages] }, { name: 'maxPerLanguage', label: 'Max samples per language', kind: 'int', initial: 10, hint: '1 to 100', wide: true }],
      warning: (v) => {
        const calls = aiCalls(samples.data ?? [], v.languages as string[], Number(v.maxPerLanguage));
        return `This run makes ${plural(calls, 'AI call')}.`;
      },
      submit: 'Start run',
      success: 'Accuracy run started',
      invalidates: ['accuracyRuns', 'accuracySummary'],
    });
  return (
    <div className="flex flex-col gap-3">
      {editable && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {busy && <span className="text-label text-fg-muted">A run is in progress.</span>}
          <Button icon={Play} disabled={busy || !samples.data} onClick={start}>Start run</Button>
        </div>
      )}
      <QueryState query={runs} skeleton={<ListLoading />}>
        {(rows) => (
          <DataTable
            caption="Accuracy runs"
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={(r) => setOpen(r.id)}
            empty={<StateView kind="empty" compact title="No runs yet" description="Accuracy runs will appear here." />}
            columns={[
              { id: 'c', header: 'Run', cell: (r) => <Cell main={<OpenButton onClick={() => setOpen(r.id)}>{when(r.created_at)}</OpenButton>} sub={r.model} /> },
              { id: 's', header: 'Status', cell: (r) => (isRunning(r.status) ? <div className="flex min-w-32 flex-col gap-1"><Status value={r.status} /><Progress done={r.processed_count} total={r.sample_count} /></div> : <Status value={r.status} />) },
              { id: 'n', header: 'Samples', align: 'right', hideBelow: 'md', cell: (r) => formatNumber(r.sample_count) },
              { id: 'a', header: 'Sentiment', align: 'right', cell: (r) => ratio(r.metrics.overall?.sentimentAccuracy) },
              { id: 'l', header: 'Language', align: 'right', hideBelow: 'lg', cell: (r) => ratio(r.metrics.overall?.languageAccuracy) },
              { id: 'cost', header: 'Cost', align: 'right', hideBelow: 'lg', cell: (r) => formatUsd(r.estimated_cost_usd_micros) },
            ]}
          />
        )}
      </QueryState>
      {open && <RunDetail id={open} onClose={() => setOpen(null)} />}
      {dialog.element}
    </div>
  );
}

export function AccuracyPage() {
  const [tab, setTab] = useTab(['summary', 'runs', 'samples'] as const);
  return (
    <Page title="Accuracy" description="How well AI analysis matches known samples.">
      <Tabs label="Accuracy sections" value={tab} onValueChange={setTab} tabs={[{ value: 'summary', label: 'Summary' }, { value: 'runs', label: 'Runs' }, { value: 'samples', label: 'Samples' }]}>
        <TabPanel value="summary"><Summary /></TabPanel>
        <TabPanel value="runs"><Runs /></TabPanel>
        <TabPanel value="samples"><Samples /></TabPanel>
      </Tabs>
    </Page>
  );
}
