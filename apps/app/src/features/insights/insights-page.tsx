import { sentiments, type Insights } from '@mdt/api';
import { Button, Card, EmptyState, formatNumber, formatPercent, icons, SkeletonBlock, StatCard, StatSkeleton } from '@mdt/ui';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { BarListChart, DonutChart, palette, sentimentColours, summarise, TrendChart, type CategoryDatum } from '../../components/charts';
import { ChartLoading } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { discoveryLabel, fillDays, languageLabel, plural, sentimentLabel, sourceLabel } from '../../lib/labels';
import { drill, mentionsLink } from '../../lib/mention-filters';
import { useCan } from '../../permissions/gate';

const isUnknown = (value: string | null | undefined) => !value?.trim() || value.trim().toLowerCase() === 'unknown';

/** Merges rows that share a key and orders them largest first. */
function rank(rows: CategoryDatum[]): CategoryDatum[] {
  const merged = new Map<string, CategoryDatum>();
  for (const row of rows) {
    const seen = merged.get(row.key);
    merged.set(row.key, seen ? { ...seen, value: seen.value + row.value } : row);
  }
  return [...merged.values()].filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
}

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div>
        <h2 id={id} className="text-section">
          {title}
        </h2>
        {description && <p className="mt-1 text-label text-fg-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Breakdown({ title, description, data, onSelect, colour = palette[0]!, limit = 8, footnote }: { title: string; description: string; data: CategoryDatum[]; onSelect: (key: string) => void; colour?: string; limit?: number; footnote?: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? data : data.slice(0, limit);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <BarListChart
        title={title}
        description={description}
        summary={summarise(title, data)}
        data={shown}
        colour={colour}
        onSelect={onSelect}
        downloadable
        legend={shown.map((d) => ({ key: d.key, label: d.label, value: d.value, colour: d.colour ?? colour }))}
        toolbar={
          data.length > limit ? (
            <Button variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll((a) => !a)}>
              {all ? 'Show fewer' : `Show all ${data.length}`}
            </Button>
          ) : undefined
        }
      />
      {footnote && <p className="px-1 text-label text-fg-muted">{footnote}</p>}
    </div>
  );
}

function InsightsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <SkeletonBlock label="Loading insights" className="grid gap-4 sm:grid-cols-3">
        <StatSkeleton />
        <StatSkeleton />
        <StatSkeleton />
      </SkeletonBlock>
      <ChartLoading />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartLoading />
        <ChartLoading />
      </div>
    </div>
  );
}

function InsightsBody({ data }: { data: Insights }) {
  const navigate = useNavigate();
  const go = (to: string) => void navigate(to);

  const view = useMemo(() => {
    const trend = fillDays(data.trend, 30);
    const sentiment = rank(
      data.sentiment
        .filter((s) => s.sentiment && (sentiments as readonly string[]).includes(s.sentiment))
        .map((s) => ({ key: s.sentiment!, label: sentimentLabel(s.sentiment), value: s.count, colour: sentimentColours[s.sentiment!] })),
    );
    const topics = rank(data.topics.filter((t) => t.topic?.trim()).map((t) => ({ key: t.topic!, label: t.topic!, value: t.count })));
    const languages = rank(data.languages.filter((l) => !isUnknown(l.language)).map((l) => ({ key: l.language!, label: languageLabel(l.language), value: l.count })));
    const unknownLanguage = data.languages.filter((l) => isUnknown(l.language)).reduce((sum, l) => sum + l.count, 0);
    const authors = rank(data.authors.filter((a) => !isUnknown(a.author)).map((a) => ({ key: a.author!, label: a.author!, value: a.count })));
    const unknownAuthor = data.authors.filter((a) => isUnknown(a.author)).reduce((sum, a) => sum + a.count, 0);
    const sources = rank(data.sources.map((s) => ({ key: s.source, label: sourceLabel(s.source), value: s.count })));
    const discovery = rank(data.discovery.map((d) => ({ key: d.discovery_method, label: discoveryLabel(d.discovery_method), value: d.count })));
    return { trend, sentiment, topics, languages, unknownLanguage, authors, unknownAuthor, sources, discovery };
  }, [data]);

  const { mentions, analyzed, relevant } = data.totals;
  const share = (n: number) => `${formatPercent(mentions ? (n / mentions) * 100 : 0)} of all mentions`;
  const recent = view.trend.reduce((sum, d) => sum + d.value, 0);
  const busiest = view.trend.reduce((best, d) => (d.value > best.value ? d : best), view.trend[0] ?? { key: '', label: '', value: 0 });
  const labelOf = (rows: CategoryDatum[], key: string) => rows.find((r) => r.key === key)?.label ?? key;

  return (
    <div className="flex flex-col gap-10">
      <Section id="insights-overview" title="Overview" description="All-time totals for this workspace.">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Mentions" value={mentions} icon={icons.mentions} emphasis trend={view.trend.map((d) => d.value)} hint={`${plural(recent, 'mention')} in the last 30 days`} onClick={() => go(mentionsLink())} />
          <StatCard label="Analysed" value={analyzed} icon={icons.insights} hint={share(analyzed)} onClick={() => go(mentionsLink({ analysisStatus: 'analyzed' }))} />
          <StatCard label="Relevant" value={relevant} icon={icons.check} hint={share(relevant)} />
        </div>
        <div className="grid gap-4 xl:grid-cols-3">
          <TrendChart
            className="xl:col-span-2"
            title="Mentions over 30 days"
            description="Select a day to see its mentions."
            summary={`Mentions over the last 30 days. ${formatNumber(recent)} in total.${busiest.value ? ` Busiest day ${busiest.label} with ${formatNumber(busiest.value)}.` : ''}`}
            data={view.trend}
            onSelect={(key) => go(drill.day(key))}
            downloadable
          />
          <DonutChart
            title="Sentiment"
            description="Only mentions that have a sentiment are counted."
            summary={summarise('Sentiment', view.sentiment)}
            data={view.sentiment}
            centreLabel="With sentiment"
            onSelect={(key) => go(drill.sentiment(key))}
            downloadable
          />
        </div>
      </Section>

      <Section id="insights-conversation" title="What people are saying" description="Select any segment to open the matching mentions.">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Breakdown title="Topics" description="The subjects that come up most." data={view.topics} onSelect={(key) => go(drill.topic(key))} />
          <Breakdown
            title="Languages"
            description="Opens a text search for the language name."
            data={view.languages}
            colour={palette[2]}
            onSelect={(key) => go(drill.search(labelOf(view.languages, key), 'language'))}
            footnote={view.unknownLanguage ? `Unknown language: ${plural(view.unknownLanguage, 'mention')}.` : undefined}
          />
        </div>
      </Section>

      <Section id="insights-origin" title="Where mentions come from">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Breakdown title="Sources" description="Coverage by channel." data={view.sources} colour={palette[1]} onSelect={(key) => go(drill.source(key))} />
          <Breakdown
            title="Authors"
            description="Opens a text search for the author's name."
            data={view.authors}
            colour={palette[3]}
            onSelect={(key) => go(drill.search(labelOf(view.authors, key), 'author'))}
            footnote={view.unknownAuthor ? `Unknown author: ${plural(view.unknownAuthor, 'mention')}.` : undefined}
          />
          <DonutChart title="Discovery method" description="How each mention was found." summary={summarise('Discovery method', view.discovery)} data={view.discovery} onSelect={(key) => go(drill.discovery(key))} downloadable />
        </div>
      </Section>
    </div>
  );
}

export default function InsightsPage() {
  useTitle('Insights');
  const insights = useEndpoint('insights');
  const can = useCan();
  return (
    <>
      <PageHeader
        eyebrow="Monitor"
        title="Insights"
        description="Patterns across every mention on record."
        actions={
          <Button asChild variant="secondary">
            <Link to="/mentions">View mentions</Link>
          </Button>
        }
      />
      <QueryState query={insights} skeleton={<InsightsSkeleton />}>
        {(data) =>
          data.totals.mentions === 0 ? (
            <Card>
              <EmptyState
                title="No insights yet"
                description="Insights appear once your first mentions are collected. Start by checking the words you track."
                action={
                  <>
                    <Button asChild>
                      <Link to="/settings/keywords">{can('keywords.write') ? 'Set up keywords' : 'View keywords'}</Link>
                    </Button>
                    {can('collection.run') && (
                      <Button asChild variant="secondary">
                        <Link to="/collection">Search for mentions</Link>
                      </Button>
                    )}
                  </>
                }
              />
            </Card>
          ) : (
            <InsightsBody data={data} />
          )
        }
      </QueryState>
    </>
  );
}
