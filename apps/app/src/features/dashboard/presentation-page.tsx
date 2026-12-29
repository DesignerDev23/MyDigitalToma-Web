import { Button, CountUp, EmptyState, formatDate, IconButton, IconTile, Logo, SentimentChip, sourceInfo } from '@mdt/ui';
import { Maximize, Minimize, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useOrganization, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { BarListChart, DonutChart, summarise, TrendChart } from '../../components/charts';
import { Panel, useNow } from '../../components/kit';
import { PageSkeleton, QueryState, useTitle } from '../../components/states';
import { formatDateTime, mentionDate, mentionTitle } from '../../lib/labels';
import { useWorkspace } from '../../session/session-provider';
import { dashboardCharts } from './dashboard-data';

export default function PresentationPage() {
  useTitle('Presentation');
  const navigate = useNavigate();
  const workspace = useWorkspace();
  const org = useOrganization();
  const tz = useTimeZone();
  const now = useNow(30_000);
  const dashboard = useEndpoint('dashboard', {}, { refetchInterval: 60_000, refetchIntervalInBackground: true });
  const charts = useMemo(() => (dashboard.data ? dashboardCharts(dashboard.data) : null), [dashboard.data]);
  const [full, setFull] = useState(false);
  const brand = org.data?.brand_name || org.data?.name || workspace.name;

  useEffect(() => {
    const onFull = () => setFull(!!document.fullscreenElement);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) void navigate('/');
    };
    document.addEventListener('fullscreenchange', onFull);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFull);
      window.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, [navigate]);

  const toggle = () => {
    const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    void action.catch(() => setFull(!!document.fullscreenElement));
  };

  return (
    <div data-theme="dark" data-surface="ink" className="brand-gradient min-h-dvh text-fg-body">
      <main id="main" className="mx-auto flex min-h-dvh max-w-[110rem] flex-col gap-6 p-4 sm:p-8">
        <header className="flex flex-wrap items-center gap-4">
          <Logo variant="symbol" className="size-10" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-title text-fg">{brand}</h1>
            <p className="text-label text-fg-muted">Live record · {formatDateTime(new Date(now).toISOString(), tz)}</p>
          </div>
          {typeof document !== 'undefined' && document.fullscreenEnabled && <IconButton icon={full ? Minimize : Maximize} label={full ? 'Exit full screen' : 'Full screen'} onClick={toggle} />}
          <Button asChild variant="secondary">
            <Link to="/">
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
              Close
            </Link>
          </Button>
        </header>
        <QueryState query={dashboard} skeleton={<PageSkeleton />}>
          {(d) =>
            !d.totals.mentions || !charts ? (
              <EmptyState
                title="Nothing to present yet"
                description="Collect some mentions first."
                action={
                  <Button asChild>
                    <Link to="/">Back to dashboard</Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid flex-1 gap-5 lg:grid-cols-12">
                <dl className="grid grid-cols-2 gap-4 lg:col-span-12 lg:grid-cols-4">
                  {(
                    [
                      ['Mentions', d.totals.mentions],
                      ['Relevant', d.totals.relevant],
                      ['Positive', charts.sentiment.find((s) => s.key === 'positive')?.value ?? 0],
                      ['Negative', charts.sentiment.find((s) => s.key === 'negative')?.value ?? 0],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="depth-card rounded-lg p-5">
                      <dt className="text-fg-soft">{label}</dt>
                      <dd className="mt-1 font-display text-metric font-semibold text-fg tabular">
                        <CountUp value={value} />
                      </dd>
                    </div>
                  ))}
                </dl>
                <TrendChart className="lg:col-span-8" title="Mentions over 30 days" summary={summarise('Mentions over 30 days', charts.trend)} data={charts.trend} height={300} />
                <DonutChart className="lg:col-span-4" title="Sentiment" summary={summarise('Sentiment', charts.sentiment)} data={charts.sentiment} height={240} />
                <BarListChart className="lg:col-span-4" title="Top topics" summary={summarise('Top topics', charts.topics)} data={charts.topics.slice(0, 6)} />
                <BarListChart className="lg:col-span-4" title="Top sources" summary={summarise('Top sources', charts.sources)} data={charts.sources.slice(0, 6)} />
                <Panel title="Latest mentions" className="lg:col-span-4">
                  <ul className="divide-y">
                    {d.recent.slice(0, 5).map((m) => (
                      <li key={m.id} className="flex items-start gap-3 py-3">
                        <IconTile icon={sourceInfo(m.source).icon} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 font-medium text-fg">{mentionTitle(m)}</p>
                          <p className="mt-1 flex flex-wrap items-center gap-2 text-label text-fg-muted">
                            <SentimentChip sentiment={m.sentiment} />
                            {formatDate(mentionDate(m), tz)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            )
          }
        </QueryState>
      </main>
    </div>
  );
}
