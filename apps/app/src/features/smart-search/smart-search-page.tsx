import { zodResolver } from '@hookform/resolvers/zod';
import { smartSearchSites, type ResponseOf, type SmartSearchSite } from '@mdt/api';
import { Banner, Button, Card, Chip, EmptyState, ErrorText, Field, Icon, Input, Skeleton, SkeletonBlock, sourceInfo } from '@mdt/ui';
import { ArrowRight, Search } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { mentionReads, useAction, useCredits, useInvalidate, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Credits, ListLoading, LockedFeature, PausedNote, RunBadge, TextLink, UpgradeLink, useNow, Waiting } from '../../components/kit';
import { ErrorState, PageHeader, QueryState, useTitle } from '../../components/states';
import { formatDateTime, plural, sourceLabel } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';
import { isLive, resultsLink, SiteList } from './smart-search-shared';

type Result = ResponseOf<'smartSearch'>;

const buildSchema = (requireQuery: boolean) =>
  z.object({
    query: z
      .string()
      .trim()
      .max(200, 'Use 200 characters or fewer')
      .refine((v) => !requireQuery || v.length > 0, 'Enter something to search for, or add a tracked keyword')
      .refine((v) => !v || v.length >= 2, 'Use at least 2 characters'),
    sites: z.array(z.enum(smartSearchSites)).min(1, 'Choose at least one site').max(3, 'Choose up to 3 sites'),
  });
type Values = z.infer<ReturnType<typeof buildSchema>>;

function LiveWait({ sites, query }: { sites: string[]; query: string }) {
  const [started] = useState(() => Date.now());
  const now = useNow(1000);
  const seconds = Math.max(0, Math.floor((now - started) / 1000));
  const names = sites.map(sourceLabel);
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-subtle p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium break-words text-fg">{query ? `Searching for “${query}”` : 'Searching for your tracked keywords'}</p>
        <span className="text-label text-fg-muted tabular" aria-hidden="true">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
      </div>
      <Waiting every={12000} stages={[...names.map((n) => `Looking through ${n}`), 'Saving what we found', 'Still searching. This can take a few minutes.']} />
      <p className="text-label text-fg-muted">A search can take a minute or more. Keep this page open.</p>
    </div>
  );
}

function SearchBox({ blocked, remaining }: { blocked: boolean; remaining: number | undefined }) {
  const can = useCan();
  const refresh = useInvalidate();
  const keywords = useEndpoint('keywords', {}, { enabled: can('keywords.read') });
  const tracked = useMemo(() => (keywords.data ?? []).filter((k) => k.kind === 'include'), [keywords.data]);
  const requireQuery = keywords.data !== undefined && tracked.length === 0;
  const schema = useMemo(() => buildSchema(requireQuery), [requireQuery]);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { query: '', sites: [...smartSearchSites] } });
  const sites = useWatch({ control: form.control, name: 'sites' });
  const query = useWatch({ control: form.control, name: 'query' });
  const [result, setResult] = useState<Result | null>(null);
  const submitting = useRef(false);

  const search = useAction('smartSearch', {
    invalidates: [...mentionReads, 'smartSearchRuns', 'smartSearchRun'],
    success: (r) => (r.status === 'failed' ? undefined : `Search finished: ${plural(r.mentionsSaved, 'mention')} saved`),
    inline: true,
    onSuccess: (r) => setResult(r),
  });
  const disabled = blocked || search.pending;

  const toggle = (site: SmartSearchSite) => {
    const next = sites.includes(site) ? sites.filter((s) => s !== site) : smartSearchSites.filter((s) => s === site || sites.includes(s));
    form.setValue('sites', next, { shouldValidate: form.formState.isSubmitted });
  };

  const submit = form.handleSubmit(async (v) => {
    if (blocked || submitting.current) return;
    submitting.current = true;
    setResult(null);
    const body: { query?: string; sites?: SmartSearchSite[] } = { sites: v.sites };
    if (v.query) body.query = v.query;
    const done = await search.run({ body });
    submitting.current = false;
    if (!done) void refresh('smartSearchRuns', ...mentionReads);
  });

  const errors = form.formState.errors;
  const hint = requireQuery
    ? 'You have no tracked keywords, so enter what to look for.'
    : tracked.length
      ? `Leave empty to search up to 5 of your tracked keywords: ${tracked
          .slice(0, 5)
          .map((k) => k.phrase)
          .join(', ')}.`
      : 'Leave empty to search up to 5 of your tracked keywords.';

  return (
    <section aria-labelledby="smart-search-title" className="depth-card p-surface flex flex-col gap-6 rounded-lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="smart-search-title" className="text-section">
            Search social media
          </h2>
          <p className="mt-1 text-fg-soft">Find public posts and save them as mentions.</p>
        </div>
        <p className="rounded-full bg-tint px-3 py-1.5 text-label font-medium text-accent-text tabular">{remaining === undefined ? 'Credits unavailable' : `${plural(remaining, 'search', 'searches')} left`}</p>
      </div>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {search.message && <Banner tone="error">{search.message}</Banner>}
        <Field label="What should we look for?" optional={!requireQuery} required={requireQuery} hint={hint} error={errors.query?.message}>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input type="search" icon={Search} maxLength={200} autoComplete="off" placeholder="A brand, product or topic" className="h-14 text-lead" disabled={disabled} {...form.register('query')} />
            <Button type="submit" size="lg" className="sm:h-14" loading={search.pending} loadingLabel="Searching" disabled={blocked}>
              Search
            </Button>
          </div>
        </Field>
        {requireQuery && (
          <TextLink to="/settings/keywords" className="-mt-2 self-start">
            Add tracked keywords
          </TextLink>
        )}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-label font-semibold text-fg">Sites</legend>
          <div className="flex flex-wrap gap-2">
            {smartSearchSites.map((site) => {
              const info = sourceInfo(site);
              return (
                <Chip key={site} icon={info.icon} selected={sites.includes(site)} disabled={disabled} invalid={!!errors.sites} onClick={() => toggle(site)}>
                  {info.label}
                </Chip>
              );
            })}
          </div>
          {errors.sites?.message && <ErrorText>{errors.sites.message}</ErrorText>}
        </fieldset>
        {search.pending && <LiveWait sites={sites} query={query.trim()} />}
      </form>
      {result && (
        <Banner
          tone={result.status === 'failed' ? 'error' : 'success'}
          title={result.status === 'failed' ? 'The search did not finish' : `${plural(result.mentionsSaved, 'mention')} saved`}
          onDismiss={() => setResult(null)}
          action={
            <>
              {result.mentionsSaved > 0 && (
                <Button asChild size="sm">
                  <Link to={resultsLink}>View results</Link>
                </Button>
              )}
              <Button asChild size="sm" variant="secondary">
                <Link to={`/smart-search/${result.id}`}>Run details</Link>
              </Button>
            </>
          }
        >
          Searched for “{result.query}” on {result.sites.map(sourceLabel).join(', ')}.
        </Banner>
      )}
      <div className="flex flex-col gap-2 border-t pt-5">
        <Credits metric="smart_searches" label="Smart searches this month" />
        <p className="text-label text-fg-muted">Each search uses one credit.</p>
      </div>
    </section>
  );
}

export default function SmartSearchPage() {
  useTitle('Smart search');
  const can = useCan();
  const run = can('smart_search.run');
  const paused = useMonitoringPaused();
  const timeZone = useTimeZone();
  const credits = useCredits('smart_searches');
  const runs = useEndpoint('smartSearchRuns', {}, { refetchInterval: (q) => (q.state.data?.some(isLive) ? 5000 : false) });
  const box = useRef<HTMLDivElement>(null);
  const blocked = paused || credits.exhausted;

  return (
    <>
      <PageHeader
        eyebrow="Intelligence"
        title="Smart search"
        description="Look for conversations on Facebook, Instagram and TikTok."
        actions={
          <Button asChild variant="secondary">
            <Link to={resultsLink}>Mentions found by search</Link>
          </Button>
        }
      />
      {paused && <PausedNote>Monitoring is paused. Past searches stay readable, but new searches are off.</PausedNote>}
      <div className="flex flex-col gap-10">
        {credits.locked ? (
          <LockedFeature title="Smart search is not in your plan" description="Upgrade your plan or add a smart search pack to search Facebook, Instagram and TikTok." />
        ) : credits.usage.isPending ? (
          <SkeletonBlock label="Loading smart search" className="depth-card p-surface flex flex-col gap-4 rounded-lg">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-14" />
            <Skeleton className="h-9 w-72 max-w-full" />
          </SkeletonBlock>
        ) : (
          <div ref={box} className="flex flex-col gap-4">
            {!!credits.usage.error && !credits.usage.data && <ErrorState compact error={credits.usage.error} onRetry={() => void credits.usage.refetch()} retrying={credits.usage.isFetching} />}
            {credits.exhausted && run && (
              <Banner tone="warning" title="No smart searches left this month" action={<UpgradeLink to="/billing/addons" variant="secondary">Get more</UpgradeLink>}>
                Credits reset at the start of next month.
              </Banner>
            )}
            {run ? (
              <SearchBox blocked={blocked} remaining={credits.remaining} />
            ) : (
              <Card className="flex flex-col gap-3">
                <Credits metric="smart_searches" label="Smart searches this month" />
                <p className="text-label text-fg-muted">An owner, admin or analyst can run smart searches.</p>
              </Card>
            )}
          </div>
        )}

        {!(credits.locked && runs.data?.length === 0) && (
          <section aria-labelledby="run-history" className="flex flex-col gap-4">
            <h2 id="run-history" className="text-section">
              Recent searches
            </h2>
            <QueryState query={runs} skeleton={<ListLoading label="Loading searches" />}>
              {(list) =>
                list.length === 0 ? (
                  <Card>
                    <EmptyState
                      title="No searches yet"
                      description={run ? 'Run your first search above. Anything found is saved to your mentions.' : 'Searches run in this workspace will be listed here.'}
                      action={
                        run && !blocked ? (
                          <Button variant="secondary" onClick={() => box.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()}>
                            Start a search
                          </Button>
                        ) : (
                          <Button asChild variant="secondary">
                            <Link to="/mentions">View mentions</Link>
                          </Button>
                        )
                      }
                    />
                  </Card>
                ) : (
                  <ul className="depth-card divide-y overflow-hidden rounded-lg">
                    {list.map((r) => (
                      <li key={r.id}>
                        <Link to={`/smart-search/${r.id}`} className="px-surface group flex items-center gap-4 py-4 transition-colors hover:bg-subtle focus-visible:-outline-offset-2">
                          <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="min-w-0 font-medium break-words text-fg group-hover:text-accent-text">{r.query}</h3>
                              <RunBadge status={r.status} />
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-label text-fg-muted">
                              <SiteList sites={r.sites} />
                              <span className="tabular">{plural(r.mentions_saved, 'mention')} saved</span>
                              <time dateTime={r.created_at} title={formatDateTime(r.created_at, timeZone)}>
                                {timeAgo(r.created_at)}
                              </time>
                            </div>
                          </div>
                          <Icon icon={ArrowRight} size={18} className="text-fg-muted group-hover:text-accent-text" />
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
