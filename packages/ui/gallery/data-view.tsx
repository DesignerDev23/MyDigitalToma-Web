import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  DataTable,
  FilePreview,
  MentionCard,
  MentionCardSkeleton,
  PlanCard,
  PlanCardSkeleton,
  SampleBadge,
  SegmentedControl,
  SentimentChip,
  StatCard,
  Stepper,
  Timeline,
  UsageMeter,
  UsageRing,
  formatDate,
  icons,
  sourceInfo,
  useToast,
  type MentionCardData,
} from '../src';
import { BarListChart, DonutChart, MultiLineChart, TrendChart, sentimentColours } from '../src/components/charts';
import { Grid, Section, Spec } from './kit';
import { sampleMentions, sampleTrend } from './sample';

type Mode = 'ready' | 'loading' | 'empty' | 'error';

function samplePdf(): Blob {
  const text = 'BT /F1 22 Tf 60 740 Td (Sample monthly media report) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([body], { type: 'application/pdf' });
}

export function DataView() {
  const [pdf, setPdf] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(samplePdf());
    setPdf(url);
    return () => URL.revokeObjectURL(url);
  }, []);
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('ready');
  const [mentions, setMentions] = useState(sampleMentions);
  const [sort, setSort] = useState<'asc' | 'desc'>('desc');
  const [step, setStep] = useState(2);
  const [file, setFile] = useState<'generating' | 'completed' | 'failed'>('completed');
  const open = (what: string) => toast.info(`Opening ${what}`);
  const state = { loading: mode === 'loading', error: mode === 'error' ? 'The figures could not be loaded.' : undefined, onRetry: () => setMode('ready') };
  const empty = mode === 'empty';

  const rows = useMemo(() => {
    const list = empty ? [] : mentions;
    return [...list].sort((a, b) => (sort === 'asc' ? 1 : -1) * ((a.published_at ?? a.created_at) < (b.published_at ?? b.created_at) ? -1 : 1));
  }, [mentions, sort, empty]);

  const steps = [
    { id: 'b', label: 'Brand' },
    { id: 'k', label: 'Search words' },
    { id: 's', label: 'Sources' },
    { id: 'c', label: 'Competitors' },
    { id: 'p', label: 'Plan' },
  ];

  return (
    <>
      <Section id="data" title="Data display" intro="Switch the mode to see every data component in its loading, empty and error states.">
        <div className="depth-glass z-sticky mb-8 lg:sticky lg:top-18 flex flex-wrap items-center gap-3 rounded-lg p-2 pl-4">
          <SampleBadge />
          <SegmentedControl label="Data state" value={mode} onValueChange={setMode} options={[{ value: 'ready', label: 'Ready' }, { value: 'loading', label: 'Loading' }, { value: 'empty', label: 'Empty' }, { value: 'error', label: 'Error' }]} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard className="sm:col-span-2" emphasis label="Total mentions" value={empty ? 0 : 1284} icon={icons.mentions} trend={empty ? undefined : sampleTrend.map((d) => d.value)} delta={empty ? null : 12} deltaLabel="this week" loading={state.loading} error={state.error} onClick={() => open('mentions')} />
          <StatCard label="Pending analysis" value={empty ? 0 : 18} icon={icons.pending} hint="Analysed automatically every minute" loading={state.loading} error={state.error} />
          <StatCard label="Bookmarked" value={empty ? 0 : 42} icon={icons.bookmark} delta={empty ? null : -4} loading={state.loading} error={state.error} onClick={() => open('bookmarks')} />
        </div>

        <div className="mt-10 flex flex-col gap-10">
          <div className="grid gap-4 lg:grid-cols-3">
            <TrendChart className="lg:col-span-2" title="Mentions, last 30 days" summary="Mentions rose over the last ten days." data={empty ? [] : sampleTrend} onSelect={(k) => open(`mentions on ${sampleTrend.find((d) => d.key === k)?.label}`)} downloadable {...state} />
            <DonutChart title="Sentiment" summary="Mostly positive coverage." data={empty ? [] : [{ key: 'positive', label: 'Positive', value: 132 }, { key: 'negative', label: 'Negative', value: 36 }, { key: 'fair', label: 'Fair', value: 72 }].map((d) => ({ ...d, colour: sentimentColours[d.key] }))} onSelect={(k) => open(`${k} mentions`)} downloadable {...state} />
            <BarListChart title="Top sources" summary="News is the largest source." data={empty ? [] : [{ key: 'newsapi', label: 'Online news', value: 96 }, { key: 'youtube', label: 'YouTube', value: 48 }, { key: 'x', label: 'X', value: 24 }]} onSelect={(k) => open(`${sourceInfo(k).label} mentions`)} {...state} />
            <MultiLineChart className="lg:col-span-2" title="Share over time" summary="Your brand compared with two competitors." series={[{ key: 'self', label: 'You' }, { key: 'a', label: 'Rival A' }, { key: 'b', label: 'Rival B' }]} data={empty ? [] : sampleTrend.slice(0, 14).map((d, i) => ({ key: d.key, label: d.label, values: { self: d.value, a: Math.round(d.value * 0.7 + (i % 3)), b: Math.round(8 + i * 0.6) } }))} onSelect={(k) => open(`mentions on ${sampleTrend.find((d) => d.key === k)?.label}`)} {...state} />
          </div>

          <Spec name="Data table" plain>
            <DataTable<MentionCardData>
              caption="Sample mentions"
              rows={rows}
              rowKey={(r) => r.id}
              onRowClick={(r) => open(r.title ?? '')}
              sort={{ id: 'date', direction: sort }}
              onSortChange={() => setSort(sort === 'asc' ? 'desc' : 'asc')}
              {...state}
              columns={[
                { id: 'title', header: 'Title', className: 'min-w-56', cell: (r) => <button type="button" className="text-left font-medium text-fg hover:text-accent-text" onClick={() => open(r.title ?? '')}>{r.title}</button> },
                { id: 'source', header: 'Source', hideBelow: 'md', cell: (r) => sourceInfo(r.source).label },
                { id: 'sentiment', header: 'Sentiment', cell: (r) => <SentimentChip sentiment={r.sentiment} /> },
                { id: 'date', header: 'Date', sortable: true, align: 'right', hideBelow: 'lg', cell: (r) => formatDate(r.published_at ?? r.created_at) },
              ]}
            />
          </Spec>

          <Spec name="Mention card" plain>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {mode === 'loading'
                ? [0, 1, 2].map((i) => <MentionCardSkeleton key={i} />)
                : mentions.map((m) => (
                    <MentionCard
                      key={m.id}
                      mention={m}
                      error={mode === 'error' ? 'Could not update the bookmark.' : undefined}
                      onOpen={() => open(m.title ?? '')}
                      onBookmark={(next) => setMentions((all) => all.map((x) => (x.id === m.id ? { ...x, bookmarked_at: next ? new Date().toISOString() : null } : x)))}
                    />
                  ))}
              <MentionCard mention={{ id: 'm4', title: null, excerpt: 'An unrelated business with a similar name.', source: 'x', sentiment: null, created_at: '2026-12-14T10:00:00Z', relevant: false }} onOpen={() => open('untitled mention')} />
            </div>
          </Spec>

          <Grid>
            <Spec name="Timeline">
              <Timeline
                {...state}
                onItemClick={(id) => open(id)}
                items={empty ? [] : [
                  { id: 'run-1', title: 'Search finished', description: '12 new mentions saved.', time: '10:42', tone: 'positive', icon: icons.check },
                  { id: 'alert-1', title: '“Refund” was mentioned', description: 'On a public Facebook page.', time: '10:15', tone: 'negative', icon: icons.alert },
                  { id: 'run-2', title: 'Report being prepared', description: 'December 2026', time: '09:58', tone: 'signal', icon: icons.reports },
                ]}
              />
            </Spec>
            <Spec name="Badges and status">
              <div className="flex flex-wrap gap-2">
                <Badge tone="positive" icon={icons.check}>Working</Badge>
                <Badge tone="pending">Not set up yet</Badge>
                <Badge tone="warning">Limited</Badge>
                <Badge tone="negative">Needs attention</Badge>
                <Badge tone="pending" icon={icons.lock}>Not in your plan</Badge>
                <Badge tone="info" icon={icons.search}>Found by search</Badge>
                <Badge tone="signal">Searching now</Badge>
              </div>
            </Spec>
          </Grid>

          <Spec name="Stepper">
            <Stepper steps={steps.map((s, i) => ({ ...s, error: mode === 'error' && i === 1 }))} current={step} loading={mode === 'loading'} onStepClick={setStep} />
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
              <Button size="sm" disabled={step === steps.length - 1} onClick={() => setStep(step + 1)}>Next</Button>
            </div>
          </Spec>

          <Grid>
            <Spec name="Usage meter">
              <UsageMeter label="Mentions" used={empty ? 0 : 820} limit={1000} loading={state.loading} error={state.error} action={<Button variant="link" size="sm" onClick={() => open('add-ons')}>Add more</Button>} />
              <UsageMeter label="Search words" used={3} limit={5} loading={state.loading} />
              <UsageMeter label="Exports" used={1} limit={1} loading={state.loading} />
            </Spec>
            <Spec name="Usage ring">
              <UsageRing label="Mentions this month" used={empty ? 0 : 420} limit={1000} unit="mentions" loading={state.loading} error={state.error} />
              <UsageRing label="Smart searches" used={9} limit={10} unit="searches" loading={state.loading} />
            </Spec>
          </Grid>
        </div>
      </Section>

      <Section id="product" title="Plans and files" intro="Sample values only. Real screens read prices and limits from GET /plans.">
        <div className="mb-4"><SampleBadge /></div>
        <div className="grid gap-5 lg:grid-cols-3">
          <PlanCard name="Starter" description="Sample plan card." priceKobo={1500000} current actionLabel="Your plan" features={[{ label: '1,000 mentions a month' }, { label: '5 search words' }, { label: 'Competitors', included: false }]} />
          <PlanCard name="Growth" description="Sample plan card." priceKobo={4500000} highlighted highlightLabel="Fits your needs" actionLabel="Choose Growth" onAction={() => open('Growth checkout')} loading={mode === 'loading'} error={mode === 'error' ? 'Checkout could not start.' : undefined} features={[{ label: '10,000 mentions a month' }, { label: 'AI briefings' }, { label: 'Competitor comparison' }]} />
          {mode === 'loading' ? <PlanCardSkeleton /> : null}
          <PlanCard className={mode === 'loading' ? 'hidden' : undefined} name="Enterprise" description="Sample plan card." priceKobo={12000000} disabled actionLabel="Not available" features={[{ label: '100,000 mentions a month' }, { label: 'All sources' }, { label: 'Longer history' }]} />
        </div>
        <div className="mt-10">
          <Spec name="File preview" plain>
            <div className="flex flex-col gap-3">
              <SegmentedControl label="File status" className="self-start" value={file} onValueChange={setFile} options={[{ value: 'generating', label: 'Generating' }, { value: 'completed', label: 'Ready' }, { value: 'failed', label: 'Failed' }]} />
              <FilePreview name="monthly-report.pdf" status={file} src={pdf} onDownload={() => toast.info('Downloading sample file')} onRetry={() => setFile('generating')} />
            </div>
          </Spec>
        </div>
      </Section>
    </>
  );
}
