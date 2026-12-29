import { zodResolver } from '@hookform/resolvers/zod';
import { Banner, Button, Card, EmptyState, Field, Icon, Input, SegmentedControl, Skeleton, SkeletonBlock, StateView } from '@mdt/ui';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { useAction, useCredits, useInvalidate, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Credits, ListLoading, LockedFeature, Panel, PausedNote, UpgradeLink, Waiting } from '../../components/kit';
import { ErrorState, PageHeader, QueryState, useTitle } from '../../components/states';
import { formatDateTime, paragraphs, plural } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';
import { AiNote, briefingPeriod } from './briefing-shared';

const presets = ['1', '7', '14', '30'];
const schema = z.object({
  days: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Enter a whole number of days')
    .refine((v) => Number(v) >= 1 && Number(v) <= 30, 'Choose between 1 and 30 days'),
});
type Values = z.infer<typeof schema>;

const stages = ['Gathering your recent mentions', 'Reading what people said', 'Writing your briefing', 'Almost there'];

function Composer({ blocked, remaining }: { blocked: boolean; remaining: number | undefined }) {
  const navigate = useNavigate();
  const refresh = useInvalidate();
  const [custom, setCustom] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { days: '7' } });
  const days = useWatch({ control: form.control, name: 'days' });
  const create = useAction('createBriefing', {
    invalidates: ['briefings', 'usage'],
    success: 'Your briefing is ready',
    inline: true,
    onSuccess: (b) => {
      if (mounted.current) void navigate(`/briefings/${b.id}`);
    },
  });
  const disabled = blocked || create.pending;

  const submit = form.handleSubmit(async (v) => {
    if (blocked || submitting.current) return;
    submitting.current = true;
    const result = await create.run({ body: { days: Number(v.days) } });
    submitting.current = false;
    if (!result) void refresh('briefings', 'usage');
  });

  return (
    <Panel title="New briefing" icon={Sparkles} description="Summarise up to 40 recent mentions from the period you choose.">
      <form noValidate onSubmit={submit} className="grid gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          {create.message && <Banner tone="error">{create.message}</Banner>}
          <div className="flex flex-col gap-2">
            <p className="text-label font-semibold text-fg">Period</p>
            <SegmentedControl
              label="Briefing period"
              className="self-start"
              disabled={disabled}
              value={custom ? 'custom' : days}
              options={[...presets.map((p) => ({ value: p, label: p === '1' ? '1 day' : `${p} days` })), { value: 'custom', label: 'Custom' }]}
              onValueChange={(v) => {
                form.clearErrors('days');
                if (v === 'custom') return setCustom(true);
                setCustom(false);
                form.setValue('days', v);
              }}
            />
          </div>
          {custom && (
            <Field label="Number of days" hint="From 1 to 30 days." error={form.formState.errors.days?.message} className="max-w-48">
              <Input type="number" inputMode="numeric" min={1} max={30} step={1} disabled={disabled} {...form.register('days')} />
            </Field>
          )}
          {create.pending ? (
            <div className="rounded-lg bg-subtle p-4">
              <Waiting stages={stages} every={8000} />
              <p className="mt-2 text-label text-fg-muted">This can take up to a couple of minutes. Keep this page open.</p>
            </div>
          ) : (
            <Button type="submit" icon={Sparkles} disabled={disabled} className="self-start">
              Write briefing
            </Button>
          )}
          <AiNote />
        </div>
        <div className="flex flex-col gap-3 rounded-lg bg-subtle p-4">
          <p className="font-display text-section text-fg tabular">{remaining === undefined ? '–' : `${plural(remaining, 'briefing')} left`}</p>
          <Credits metric="ai_briefings" label="AI briefings this month" />
          <p className="text-label text-fg-muted">Each briefing uses one credit.</p>
        </div>
      </form>
    </Panel>
  );
}

export default function BriefingsPage() {
  useTitle('Briefings');
  const can = useCan();
  const write = can('briefings.write');
  const paused = useMonitoringPaused();
  const timeZone = useTimeZone();
  const credits = useCredits('ai_briefings');
  const analysis = useEndpoint('analysisStatus', {}, { enabled: can('analysis.read') });
  const briefings = useEndpoint('briefings');
  const unavailable = analysis.data?.configured === false;
  const composer = useRef<HTMLDivElement>(null);

  const focusComposer = () => {
    composer.current?.scrollIntoView({ block: 'center' });
    composer.current?.querySelector<HTMLButtonElement>('button[type="submit"]')?.focus();
  };

  const checking = credits.usage.isPending || (can('analysis.read') && analysis.isPending);
  const canCompose = write && !credits.locked && !unavailable && !checking;

  return (
    <>
      <PageHeader eyebrow="Intelligence" title="Briefings" description="A written summary of your coverage, whenever you need one." />
      {paused && <PausedNote>Monitoring is paused. Past briefings stay readable, but new ones cannot be written.</PausedNote>}
      <div className="flex flex-col gap-10">
        {credits.locked ? (
          <LockedFeature title="AI briefings are not in your plan" description="Upgrade your plan or add a briefing pack to get written summaries of your coverage." />
        ) : unavailable ? (
          <Card>
            <StateView
              kind="error"
              title="Briefings are unavailable"
              description="AI analysis and briefings are temporarily unavailable. Please try again later."
              onRetry={() => void analysis.refetch()}
              retrying={analysis.isFetching}
              compact
            />
          </Card>
        ) : checking ? (
          <SkeletonBlock label="Loading briefing options" className="depth-card p-surface flex flex-col gap-4 rounded-lg">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-10 w-80 max-w-full" />
            <Skeleton className="h-10 w-36" />
          </SkeletonBlock>
        ) : (
          <div ref={composer} className="flex flex-col gap-4">
            {!!credits.usage.error && !credits.usage.data && <ErrorState compact error={credits.usage.error} onRetry={() => void credits.usage.refetch()} retrying={credits.usage.isFetching} />}
            {!!analysis.error && !analysis.data && <ErrorState compact error={analysis.error} onRetry={() => void analysis.refetch()} retrying={analysis.isFetching} />}
            {credits.exhausted && write && (
              <Banner tone="warning" title="No briefings left this month" action={<UpgradeLink to="/billing/addons" variant="secondary">Get more</UpgradeLink>}>
                Credits reset at the start of next month.
              </Banner>
            )}
            {write ? (
              <Composer blocked={paused || credits.exhausted} remaining={credits.remaining} />
            ) : (
              <Card className="flex flex-col gap-3">
                <Credits metric="ai_briefings" label="AI briefings this month" />
                <p className="text-label text-fg-muted">An owner, admin or analyst can write new briefings.</p>
              </Card>
            )}
          </div>
        )}

        {!(credits.locked && briefings.data?.length === 0) && (
          <section aria-labelledby="briefing-history" className="flex flex-col gap-4">
            <h2 id="briefing-history" className="text-section">
              History
            </h2>
            <QueryState query={briefings} skeleton={<ListLoading label="Loading briefings" />}>
              {(list) =>
                list.length === 0 ? (
                  <Card>
                    <EmptyState
                      title="No briefings yet"
                      description={canCompose ? 'Choose a period above and write your first briefing.' : 'Briefings written for this workspace will be kept here.'}
                      action={
                        canCompose && !paused && !credits.exhausted ? (
                          <Button variant="secondary" onClick={focusComposer}>
                            Choose a period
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
                    {list.map((b) => (
                      <li key={b.id}>
                        <Link to={`/briefings/${b.id}`} className="px-surface group flex items-start gap-4 py-5 transition-colors hover:bg-subtle focus-visible:-outline-offset-2">
                          <div className="min-w-0 flex-1">
                            <p className="eyebrow mb-1.5">{briefingPeriod(b, timeZone)}</p>
                            <h3 className="text-card-title break-words group-hover:text-accent-text">{b.title}</h3>
                            <p className="mt-1.5 line-clamp-2 text-fg-soft">{paragraphs(b.body)[0]}</p>
                            <time dateTime={b.created_at} title={formatDateTime(b.created_at, timeZone)} className="mt-2 block text-label text-fg-muted">
                              {timeAgo(b.created_at)}
                            </time>
                          </div>
                          <Icon icon={ArrowRight} size={18} className="mt-1 text-fg-muted group-hover:text-accent-text" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )
              }
            </QueryState>
          </section>
        )}
      </div>
    </>
  );
}
