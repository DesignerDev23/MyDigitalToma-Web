import { isUuid, sentiments, type CompetitorList, type Sentiment } from '@mdt/api';
import { Badge, Button, Card, cn, EmptyState, formatDate, formatNumber, formatPercent, MentionCard, MentionCardSkeleton, StateView } from '@mdt/ui';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { BackLink, CardsLoading, ChartLoading, ExternalLinkTo, Fact, FilterSelect, Panel, PausedNote } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { plural, sentimentOptions, sourceOptions } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';
import { Change, ComparisonFilters, ComparisonTrend, NetSentiment, orderedBrands, RankList, sourceItems, topicItems, useComparisonFilters } from './comparison';
import { allowanceNote, CollectButton, CompetitorsLocked, EnableSwitch, useCompetitorDialogs } from './competitor-actions';

type Listed = CompetitorList['competitors'][number];
const PAGE = 20;

function Missing() {
  return (
    <Card>
      <StateView
        kind="notFound"
        title="Competitor not found"
        description="It may have been deleted, or the link is wrong."
        action={
          <Button asChild variant="secondary">
            <Link to="/competitors">Back to competitors</Link>
          </Button>
        }
      />
    </Card>
  );
}

function DetailComparison({ competitor }: { competitor: Listed }) {
  const filters = useComparisonFilters();
  const comparison = useEndpoint('comparison', { query: filters.query }, { keepPrevious: true });
  return (
    <section aria-labelledby="detail-comparison" className="flex flex-col gap-4">
      <h2 id="detail-comparison" className="text-section">
        Compared with your brand
      </h2>
      <ComparisonFilters filters={filters} />
      <div aria-busy={comparison.isPlaceholderData || undefined} className={cn('transition-opacity', comparison.isPlaceholderData && 'opacity-60')}>
        <QueryState query={comparison} skeleton={<ChartLoading />}>
          {(data) => {
            const all = orderedBrands(data);
            const brand = all.find((b) => b.id === competitor.id);
            const own = all.find((b) => b.own);
            if (!brand) {
              return (
                <Card>
                  <EmptyState
                    compact
                    title="Not in the comparison"
                    description={competitor.enabled ? 'This competitor has no comparison data for the chosen period.' : 'Turn this competitor on to include it in the comparison.'}
                    action={
                      <Button asChild variant="secondary">
                        <Link to="/competitors">Open full comparison</Link>
                      </Button>
                    }
                  />
                </Card>
              );
            }
            const pair = own ? [own, brand] : [brand];
            return (
              <div className="flex flex-col gap-4">
                <Card>
                  <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <Fact label={`Mentions in ${plural(data.days, 'day')}`}>
                      <span className="font-display text-section tabular">{formatNumber(brand.mentions)}</span>
                      <span className="mt-1 block">
                        <Change value={brand.changePercent} />
                      </span>
                    </Fact>
                    <Fact label="Share of voice">
                      <span className="font-display text-section tabular">{formatPercent(brand.shareOfVoice, 1)}</span>
                      {own && <span className="mt-1 block text-label font-normal text-fg-muted tabular">You: {formatPercent(own.shareOfVoice, 1)}</span>}
                    </Fact>
                    <Fact label="Previous period">
                      <span className="font-display text-section tabular">{formatNumber(brand.previousMentions)}</span>
                      <span className="mt-1 block text-label font-normal text-fg-muted">mentions</span>
                    </Fact>
                    <Fact label="Your mentions">
                      <span className="font-display text-section tabular">{own ? formatNumber(own.mentions) : '–'}</span>
                      {own && (
                        <span className="mt-1 block">
                          <Change value={own.changePercent} />
                        </span>
                      )}
                    </Fact>
                  </dl>
                </Card>
                <ComparisonTrend data={data} brands={pair} />
                <div className="grid items-start gap-4 lg:grid-cols-3">
                  <Panel title="Net sentiment" description="-100 to +100">
                    <div className="flex flex-col gap-5">
                      {[brand, own].map((b) => b && <NetSentiment key={b.id} brand={b} />)}
                    </div>
                  </Panel>
                  <Panel title="Top topics">
                    <RankList items={topicItems(brand)} empty="No topics in this period." />
                  </Panel>
                  <Panel title="Sources">
                    <RankList items={sourceItems(brand)} empty="No sources in this period." />
                  </Panel>
                </div>
              </div>
            );
          }}
        </QueryState>
      </div>
    </section>
  );
}

function CompetitorMentions({ competitor }: { competitor: Listed }) {
  const [params, setParams] = useSearchParams();
  const timeZone = useTimeZone();
  const rawSentiment = params.get('sentiment');
  const sentiment = (sentiments as readonly string[]).includes(rawSentiment ?? '') ? (rawSentiment as Sentiment) : undefined;
  const source = params.get('mentionSource')?.trim().slice(0, 40) || undefined;
  const rawOffset = Number(params.get('offset') ?? 0);
  const offset = Number.isInteger(rawOffset) && rawOffset > 0 ? rawOffset : 0;

  const query = useMemo(() => ({ limit: PAGE, offset, ...(sentiment ? { sentiment } : {}), ...(source ? { source } : {}) }), [offset, sentiment, source]);
  const mentions = useEndpoint('competitorMentions', { id: competitor.id, query }, { keepPrevious: true });

  const set = (changes: Record<string, string | undefined>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  const filtered = !!(sentiment || source);
  const clear = () => set({ sentiment: undefined, mentionSource: undefined, offset: undefined });

  return (
    <section aria-labelledby="competitor-mentions" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="competitor-mentions" className="text-section">
            Mentions
          </h2>
          <p className="mt-1 text-label text-fg-muted">Open the original post or article for the full story.</p>
        </div>
        <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
          <FilterSelect label="Sentiment" all="All sentiment" value={sentiment} options={sentimentOptions} onChange={(v) => set({ sentiment: v, offset: undefined })} className="sm:w-44" />
          <FilterSelect label="Mention source" all="All sources" value={source} options={sourceOptions} onChange={(v) => set({ mentionSource: v, offset: undefined })} className="sm:w-44" />
        </div>
      </div>
      <div aria-busy={mentions.isPlaceholderData || undefined} className={cn('transition-opacity', mentions.isPlaceholderData && 'opacity-60')}>
        <QueryState
          query={mentions}
          skeleton={
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <MentionCardSkeleton key={i} />
              ))}
            </div>
          }
        >
          {(items) => {
            const hasMore = items.length >= PAGE;
            return (
              <div className="flex flex-col gap-4">
                {items.length ? (
                  <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((m) => (
                      <li key={m.id} className="min-w-0">
                        <MentionCard mention={{ ...m, canonical_url: m.url }} timeZone={timeZone} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Card>
                    <EmptyState
                      compact
                      title={offset ? 'No more mentions' : filtered ? 'No mentions match' : 'No mentions yet'}
                      description={offset ? 'You have reached the end of this list.' : filtered ? 'Try a different sentiment or source.' : `Mentions of ${competitor.name} will appear here after a search.`}
                      action={
                        offset ? (
                          <Button variant="secondary" onClick={() => set({ offset: undefined })}>
                            Back to first page
                          </Button>
                        ) : filtered ? (
                          <Button variant="secondary" onClick={clear}>
                            Clear filters
                          </Button>
                        ) : (
                          <Button variant="secondary" onClick={() => void mentions.refetch()} loading={mentions.isFetching}>
                            Check again
                          </Button>
                        )
                      }
                    />
                  </Card>
                )}
                {(offset > 0 || hasMore) && (
                  <nav aria-label="Mention pages" className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-label text-fg-muted tabular" aria-live="polite">
                      {items.length ? `Showing ${formatNumber(offset + 1)}–${formatNumber(offset + items.length)}` : 'End of list'}
                    </p>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={offset === 0 || mentions.isPlaceholderData} onClick={() => set({ offset: offset - PAGE > 0 ? String(offset - PAGE) : undefined })}>
                        Previous
                      </Button>
                      <Button variant="secondary" size="sm" iconRight={ChevronRight} disabled={!hasMore || mentions.isPlaceholderData} onClick={() => set({ offset: String(offset + PAGE) })}>
                        Next
                      </Button>
                    </div>
                  </nav>
                )}
              </div>
            );
          }}
        </QueryState>
      </div>
    </section>
  );
}

function Detail({ competitor, list }: { competitor: Listed; list: CompetitorList }) {
  const can = useCan();
  const paused = useMonitoringPaused();
  const timeZone = useTimeZone();
  const navigate = useNavigate();
  const dialogs = useCompetitorDialogs(() => void navigate('/competitors', { replace: true }));
  const write = can('keywords.write');

  return (
    <div className="flex flex-col gap-10">
      <Panel
        title="Profile"
        action={
          write && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-2 inline-flex items-center gap-2 text-label text-fg-soft">
                <EnableSwitch competitor={competitor} full={list.used >= list.limit} />
                <span aria-hidden="true">{competitor.enabled ? 'On' : 'Off'}</span>
              </span>
              <Button variant="secondary" size="sm" icon={Pencil} disabled={paused} onClick={() => dialogs.edit(competitor)}>
                Edit
              </Button>
              <Button variant="ghost" size="sm" icon={Trash2} disabled={paused} onClick={() => dialogs.remove(competitor)}>
                Delete
              </Button>
            </div>
          )
        }
      >
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Fact label="Status">
            <Badge tone={competitor.enabled ? 'positive' : 'pending'}>{competitor.enabled ? 'Tracking' : 'Off'}</Badge>
          </Fact>
          <Fact label="Mentions on record">
            <span className="tabular">{formatNumber(competitor.mentions)}</span>
          </Fact>
          <Fact label="Last collected">{competitor.last_collected_at ? timeAgo(competitor.last_collected_at) : 'Not collected yet'}</Fact>
          <Fact label="Added">{formatDate(competitor.created_at, timeZone)}</Fact>
          <Fact label="Search phrases" className="sm:col-span-2">
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {competitor.phrases.map((p) => (
                <li key={p} className="rounded-sm bg-tint px-2 py-0.5 text-label font-normal text-fg-soft">
                  {p}
                </li>
              ))}
            </ul>
          </Fact>
          <Fact label="Website" className="sm:col-span-2">
            {competitor.website ? <ExternalLinkTo href={competitor.website} className="break-all">{competitor.website}</ExternalLinkTo> : <span className="font-normal text-fg-muted">Not set</span>}
          </Fact>
        </dl>
        {can('collection.run') && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-4">
            <CollectButton competitor={competitor} />
            <p className="text-label text-fg-muted">{allowanceNote} You can collect once every 30 minutes.</p>
          </div>
        )}
      </Panel>
      {can('dashboard.read') && <DetailComparison competitor={competitor} />}
      {can('mentions.read') && <CompetitorMentions competitor={competitor} />}
      {dialogs.dialogs}
    </div>
  );
}

export default function CompetitorDetailPage() {
  const { id } = useParams();
  const valid = isUuid(id);
  const competitors = useEndpoint('competitors', {}, { enabled: valid });
  const paused = useMonitoringPaused();
  const found = competitors.data?.competitors.find((c) => c.id === id);
  const title = found?.name ?? 'Competitor';
  useTitle(title);
  return (
    <>
      <BackLink to="/competitors">All competitors</BackLink>
      <PageHeader eyebrow="Competitor" title={title} description={found ? `${plural(found.mentions, 'mention')} on record` : undefined} />
      {paused && <PausedNote>Monitoring is paused. You can still read this competitor's data, but changes and new searches are off.</PausedNote>}
      {!valid ? (
        <Missing />
      ) : (
        <QueryState query={competitors} skeleton={<CardsLoading count={3} />}>
          {(list) => {
            if (list.limit <= 0) return <CompetitorsLocked />;
            const competitor = list.competitors.find((c) => c.id === id);
            return competitor ? <Detail key={competitor.id} competitor={competitor} list={list} /> : <Missing />;
          }}
        </QueryState>
      )}
    </>
  );
}
