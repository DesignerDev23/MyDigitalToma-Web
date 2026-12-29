import type { CompetitorList } from '@mdt/api';
import { Badge, Button, Card, cn, Dropdown, EmptyState, Icon, IconButton, UsageMeter, usageTone } from '@mdt/ui';
import { Ellipsis, Info, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { CardsLoading, ChartLoading, Credits, PausedNote, TextLink } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { plural } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';
import { ComparisonFilters, ComparisonView, useComparisonFilters } from './comparison';
import { allowanceNote, CollectButton, CompetitorsLocked, EnableSwitch, useCompetitorDialogs } from './competitor-actions';

function ComparisonSection() {
  const filters = useComparisonFilters();
  const [, setParams] = useSearchParams();
  const comparison = useEndpoint('comparison', { query: filters.query }, { keepPrevious: true });
  const reset = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('days', '90');
        next.delete('source');
        return next;
      },
      { replace: true },
    );
  return (
    <section aria-labelledby="comparison-title" className="flex flex-col gap-4">
      <h2 id="comparison-title" className="text-section">
        Comparison
      </h2>
      <ComparisonFilters filters={filters} />
      <div aria-busy={comparison.isPlaceholderData || undefined} className={cn('transition-opacity', comparison.isPlaceholderData && 'opacity-60')}>
        <QueryState
          query={comparison}
          skeleton={
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartLoading />
              <ChartLoading />
            </div>
          }
        >
          {(data) => <ComparisonView data={data} onReset={reset} />}
        </QueryState>
      </div>
    </section>
  );
}

function CompetitorsBody({ list }: { list: CompetitorList }) {
  const can = useCan();
  const write = can('keywords.write');
  const paused = useMonitoringPaused();
  const dialogs = useCompetitorDialogs();
  const full = list.used >= list.limit;
  const addButton = write && (
    <Button icon={Plus} onClick={dialogs.add} disabled={paused || full}>
      Add competitor
    </Button>
  );

  return (
    <div className="flex flex-col gap-10">
      <Card className="grid gap-6 md:grid-cols-2">
        <UsageMeter label="Competitor slots" used={list.used} limit={list.limit} action={usageTone(list.used, list.limit) !== 'ok' ? <TextLink to="/billing/addons">Get more</TextLink> : undefined} />
        <Credits metric="monthly_mentions" label="Monthly mentions" />
      </Card>

      <section aria-labelledby="tracked-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="tracked-title" className="text-section">
              Tracked competitors
            </h2>
            <p className="mt-1 flex items-start gap-1.5 text-label text-fg-muted">
              <Icon icon={Info} size={14} className="mt-0.5" />
              {allowanceNote} Only competitors that are on use a slot.
            </p>
          </div>
          {list.competitors.length > 0 && addButton}
        </div>
        {full && write && <p className="text-label text-fg-soft">All slots are in use. Turn a competitor off or add slots to track another.</p>}
        {list.competitors.length === 0 ? (
          <Card>
            <EmptyState
              title="Add your first competitor"
              description={write ? 'Track another brand to compare share of voice, sentiment and topics with your own.' : 'An owner, admin or analyst can add competitors to compare.'}
              action={
                addButton || (
                  <Button asChild variant="secondary">
                    <Link to="/insights">See your insights</Link>
                  </Button>
                )
              }
            />
          </Card>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.competitors.map((c) => (
              <li key={c.id} className={cn('depth-card p-surface flex min-w-0 flex-col gap-4 rounded-lg', !c.enabled && 'bg-subtle')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-card-title break-words">
                      <Link to={`/competitors/${c.id}`} className="rounded-sm hover:text-accent-text hover:underline">
                        {c.name}
                      </Link>
                    </h3>
                    <p className="mt-1 text-label text-fg-muted tabular">{plural(c.mentions, 'mention')}</p>
                  </div>
                  {write ? <EnableSwitch competitor={c} full={full} /> : <Badge tone={c.enabled ? 'positive' : 'pending'}>{c.enabled ? 'On' : 'Off'}</Badge>}
                </div>
                <ul aria-label={`Search phrases for ${c.name}`} className="flex flex-wrap gap-1.5">
                  {c.phrases.map((p) => (
                    <li key={p} className="max-w-full rounded-sm bg-tint px-2 py-0.5 text-label break-words text-fg-soft">
                      {p}
                    </li>
                  ))}
                </ul>
                <p className="mt-auto text-label text-fg-muted">{c.last_collected_at ? `Last collected ${timeAgo(c.last_collected_at).toLowerCase()}` : 'Not collected yet'}</p>
                <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                  <CollectButton competitor={c} />
                  <TextLink to={`/competitors/${c.id}`} className="ml-auto">
                    Details
                  </TextLink>
                  {write && (
                    <Dropdown
                      trigger={<IconButton size="sm" icon={Ellipsis} label={`Actions for ${c.name}`} disabled={paused} />}
                      items={[
                        { label: 'Edit', icon: Pencil, onSelect: () => dialogs.edit(c) },
                        { label: 'Delete', icon: Trash2, danger: true, onSelect: () => dialogs.remove(c) },
                      ]}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {list.competitors.length > 0 && can('dashboard.read') && <ComparisonSection />}
      {dialogs.dialogs}
    </div>
  );
}

export default function CompetitorsPage() {
  useTitle('Competitors');
  const competitors = useEndpoint('competitors');
  const paused = useMonitoringPaused();
  return (
    <>
      <PageHeader eyebrow="Monitor" title="Competitors" description="See how your coverage compares with other brands." />
      {paused && <PausedNote>Monitoring is paused. You can still read competitor data, but changes and new searches are off.</PausedNote>}
      <QueryState query={competitors} skeleton={<CardsLoading count={3} />}>
        {(list) => (list.limit <= 0 ? <CompetitorsLocked /> : <CompetitorsBody list={list} />)}
      </QueryState>
    </>
  );
}
