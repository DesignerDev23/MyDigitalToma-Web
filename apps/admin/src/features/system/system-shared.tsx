import type { PlatformResponse } from '@mdt/api/platform';
import { Badge, cn, Icon, ListSkeleton, SkeletonBlock, sourceInfo } from '@mdt/ui';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { Panel, Status, TextLink } from '../../components/kit';
import { QueryState } from '../../components/states';
import { formatNumber, label, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';

type System = PlatformResponse<'system'>;

const backlogLinks: Array<[keyof System['backlog'], string, string]> = [
  ['failed_mail', 'Failed emails', '/communications/mail?status=failed'],
  ['pending_analysis', 'Mentions waiting for analysis', '/ai'],
  ['failed_reports', 'Failed reports', '/communications/reports?status=failed'],
  ['failed_exports', 'Failed exports', '/communications/exports?status=failed'],
  ['failed_collection_24h', 'Failed collections in 24 hours', '/monitoring/runs?status=failed'],
];

export function Backlog({ backlog }: { backlog: System['backlog'] }) {
  return (
    <ul className="divide-y">
      {backlogLinks.map(([key, name, to]) => (
        <li key={key}>
          <Link to={to} className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-sm px-2 hover:bg-hover">
            <span className="text-fg-soft">{name}</span>
            <span className="flex items-center gap-2">
              <Badge tone={backlog[key] > 0 ? 'warning' : 'positive'}>{formatNumber(backlog[key])}</Badge>
              <Icon icon={ChevronRight} size={16} className="text-fg-muted" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const integrationNames: Record<string, string> = { billing: 'Billing', paystackMode: 'Paystack mode', openai: 'OpenAI', mail: 'Mail', storage: 'Storage', newsapi: 'NewsAPI', serpapi: 'SerpApi', youtube: 'YouTube', x: 'X', apify: 'Apify' };

export function Integrations({ integrations }: { integrations: System['integrations'] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {Object.entries(integrations).map(([key, value]) => (
        <div key={key} className="flex items-center justify-between gap-3 border-b py-1.5">
          <dt className="text-fg-soft">{integrationNames[key] ?? label(key)}</dt>
          <dd>{typeof value === 'boolean' ? <Badge tone={value ? 'positive' : 'pending'}>{value ? 'Configured' : 'Not configured'}</Badge> : <span className="font-medium text-fg">{value ?? '—'}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ConnectorSummary() {
  const connectors = useEndpoint('connectors');
  return (
    <Panel title="Connector health" action={<TextLink to="/monitoring/connectors">Connectors</TextLink>}>
      <QueryState query={connectors} compact skeleton={<SkeletonBlock><ListSkeleton rows={4} /></SkeletonBlock>}>
        {(list) => (
          <ul className="divide-y">
            {list.map((c) => {
              const info = sourceInfo(c.code);
              return (
                <li key={c.code} className="flex items-center justify-between gap-3 py-2">
                  <span className={cn('flex items-center gap-2', !c.enabled && 'text-fg-muted')}>
                    <Icon icon={info.icon} size={16} />
                    {info.label}
                  </span>
                  <span className="flex flex-wrap justify-end gap-1.5">
                    {!c.enabled && <Badge>Off</Badge>}
                    <Status value={c.health?.status ?? (c.configured ? 'pending' : 'not_set_up')} text={!c.health && c.configured ? 'Not checked' : undefined} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </QueryState>
    </Panel>
  );
}

export function RecentFailures({ limit = 6 }: { limit?: number }) {
  const jobs = useEndpoint('failedJobs');
  const access = useCan();
  return (
    <Panel title="Recent job failures" action={access.call('system') ? <TextLink to="/system">Health</TextLink> : undefined}>
      <QueryState query={jobs} compact skeleton={<SkeletonBlock><ListSkeleton rows={4} /></SkeletonBlock>}>
        {(data) => {
          const list = Object.entries(data)
            .flatMap(([queue, rows]) => rows.map((r) => ({ ...r, queue })))
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, limit);
          if (!list.length) return <p className="text-fg-muted">No recent failures.</p>;
          return (
            <ul className="divide-y">
              {list.map((j) => (
                <li key={`${j.queue}-${j.id}`} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-fg">{label(j.name)}</span>
                    <span className="text-label text-fg-muted">{label(j.queue)} · {when(new Date(j.timestamp).toISOString())}</span>
                  </div>
                  {j.failedReason && <p className="line-clamp-2 text-label break-words text-fg-soft">{j.failedReason}</p>}
                </li>
              ))}
            </ul>
          );
        }}
      </QueryState>
    </Panel>
  );
}
