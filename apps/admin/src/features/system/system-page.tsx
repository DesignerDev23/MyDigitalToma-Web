import { connectorCodes, queues, type Body, type ConnectorCode, type PlatformResponse } from '@mdt/api/platform';
import { Badge, Banner, Button, DataTable, Icon, sourceInfo, StateView, Switch } from '@mdt/ui';
import { Eraser, RefreshCw, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useEndpoint, useInvalidate } from '../../api/hooks';
import { useDialog } from '../../components/form';
import { Cell, DetailDrawer, Facts, IdText, ListLoading, OpenButton, Panel, RowMenu, Section, useNow, YesNo } from '../../components/kit';
import { Page, PageSkeleton, QueryState } from '../../components/states';
import { duration, formatNumber, label, plural, sourceLabel, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';
import { Backlog, Integrations } from './system-shared';

const STALE_MS = 30 * 60_000;
export const isStale = (lastRunAt: string | null, now = Date.now()) => !lastRunAt || now - Date.parse(lastRunAt) > STALE_MS;

type Job = PlatformResponse<'failedJobs'>[string][number] & { queue: string };
const jobTime = (j: Job) => when(new Date(j.timestamp).toISOString());

function FailedJobs() {
  const jobs = useEndpoint('failedJobs');
  const [open, setOpen] = useState<Job | null>(null);
  return (
    <Section title="Failed jobs">
      <QueryState query={jobs} skeleton={<ListLoading />}>
        {(data) => {
          const rows = Object.entries(data).flatMap(([queue, list]) => list.map((j) => ({ ...j, queue }))).sort((a, b) => b.timestamp - a.timestamp);
          return (
            <DataTable
              caption="Failed jobs"
              rows={rows}
              rowKey={(j) => `${j.queue}-${j.id}`}
              onRowClick={setOpen}
              empty={<StateView kind="empty" compact title="No failed jobs" description="Every queue is clear." />}
              columns={[
                { id: 'n', header: 'Job', cell: (j) => <Cell main={<OpenButton onClick={() => setOpen(j)}>{label(j.name)}</OpenButton>} sub={label(j.queue)} /> },
                { id: 'r', header: 'Reason', className: 'max-w-md', hideBelow: 'md', cell: (j) => <span className="line-clamp-2 break-words">{j.failedReason ?? '—'}</span> },
                { id: 't', header: 'Failed', cell: jobTime },
              ]}
            />
          );
        }}
      </QueryState>
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={label(open.name)} description={label(open.queue)}>
          <Facts items={[['Failed', jobTime(open)], ['Job ID', <IdText key="i" id={open.id} />]]} />
          <Banner tone="error" title="Reason"><span className="break-words whitespace-pre-wrap">{open.failedReason ?? 'No reason recorded.'}</span></Banner>
        </DetailDrawer>
      )}
    </Section>
  );
}

export function HealthPage() {
  const system = useEndpoint('system');
  const invalidate = useInvalidate();
  const dialog = useDialog();
  const now = useNow();
  return (
    <Page title="Health" description="The API, its integrations and background queues." actions={<Button variant="secondary" icon={RefreshCw} loading={system.isFetching} onClick={() => void invalidate('system', 'failedJobs')}>Refresh</Button>}>
      <QueryState query={system} skeleton={<PageSkeleton />}>
        {(s) => {
          const rows = queues.flatMap((name) => (s.queues[name] ? [{ name, ...s.queues[name] }] : []));
          const stale = rows.filter((q) => isStale(q.lastRunAt, now));
          return (
            <>
              {stale.length > 0 && <Banner tone="warning" title={`${plural(stale.length, 'queue')} may be stalled`}>{stale.map((q) => label(q.name)).join(', ')} {stale.length === 1 ? 'has' : 'have'} not run in the last 30 minutes.</Banner>}
              <div className="grid gap-4 xl:grid-cols-2">
                <Panel title="Service">
                  <Facts items={[['Environment', label(s.environment)], ['Uptime', duration(s.uptimeSeconds)], ['Database', <YesNo key="d" value={s.database.ok} yes="Healthy" no="Unavailable" />], ['Database latency', `${formatNumber(s.database.latencyMs)} ms`]]} />
                </Panel>
                <Panel title="Backlog"><Backlog backlog={s.backlog} /></Panel>
              </div>
              <Panel title="Integrations"><Integrations integrations={s.integrations} /></Panel>
              <Section title="Queues">
                <DataTable
                  caption="Queues"
                  rows={rows}
                  rowKey={(q) => q.name}
                  columns={[
                    { id: 'q', header: 'Queue', cell: (q) => <span className="font-medium text-fg">{label(q.name)}</span> },
                    { id: 'w', header: 'Waiting', align: 'right', hideBelow: 'md', cell: (q) => formatNumber(q.waiting) },
                    { id: 'a', header: 'Active', align: 'right', hideBelow: 'md', cell: (q) => formatNumber(q.active) },
                    { id: 'd', header: 'Delayed', align: 'right', hideBelow: 'lg', cell: (q) => formatNumber(q.delayed) },
                    { id: 'f', header: 'Failed', align: 'right', cell: (q) => (q.failed ? <Badge tone="negative">{formatNumber(q.failed)}</Badge> : '0') },
                    { id: 'c', header: 'Completed', align: 'right', hideBelow: 'lg', cell: (q) => formatNumber(q.completed) },
                    { id: 'l', header: 'Last run', cell: (q) => <span className="flex flex-wrap items-center gap-2">{q.lastRunAt ? when(q.lastRunAt) : 'Never'}{isStale(q.lastRunAt, now) && <Badge tone="warning">Stale</Badge>}</span> },
                    {
                      id: 'm',
                      header: 'Actions',
                      align: 'right',
                      cell: (q) => (
                        <RowMenu
                          label={label(q.name)}
                          items={[
                            { label: 'Retry failed jobs', icon: RotateCcw, disabled: !q.failed, onSelect: () => dialog.open({ endpoint: 'retryQueue', id: q.name, title: `Retry ${label(q.name)} jobs?`, description: 'Failed jobs run again now and their failures are cleared.', submit: 'Retry jobs', success: (r) => `${plural(r.affected, 'failure')} retried`, invalidates: ['system', 'failedJobs'] }) },
                            { label: 'Clean failures', icon: Eraser, danger: true, disabled: !q.failed, onSelect: () => dialog.open({ endpoint: 'cleanQueue', id: q.name, title: `Clean ${label(q.name)} failures?`, description: 'Recorded failures are deleted without retrying.', submit: 'Clean failures', destructive: true, success: (r) => `${plural(r.affected, 'failure')} cleaned`, invalidates: ['system', 'failedJobs'] }) },
                          ]}
                        />
                      ),
                    },
                  ]}
                />
              </Section>
            </>
          );
        }}
      </QueryState>
      <FailedJobs />
      {dialog.element}
    </Page>
  );
}

type Settings = PlatformResponse<'settings'>;
type Flag = Exclude<keyof Settings, 'disabledConnectors'>;
const flags: Array<[Flag, string, string]> = [
  ['signupEnabled', 'Customer sign-up', 'New customers can create accounts.'],
  ['collectionEnabled', 'Collection', 'Mentions are collected for every workspace.'],
  ['analysisEnabled', 'AI analysis', 'Collected mentions are analysed by AI.'],
  ['autoMonthlyReportsEnabled', 'Automatic monthly reports', 'Monthly reports are generated and emailed automatically.'],
];

export function PlatformSettingsPage() {
  const settings = useEndpoint('settings');
  const editable = useCan().call('updateSettings');
  const dialog = useDialog();
  const change = (body: Body<'settings'>, name: string, on: boolean) =>
    dialog.open({
      endpoint: 'updateSettings',
      base: body,
      title: `Turn ${on ? 'on' : 'off'} ${name}?`,
      description: on ? `${name} is turned back on across the platform.` : `${name} stops across the whole platform until it is turned back on.`,
      submit: on ? 'Turn on' : 'Turn off',
      destructive: !on,
      success: `${name} turned ${on ? 'on' : 'off'}`,
      invalidates: ['settings', 'connectors', 'analysis'],
    });
  return (
    <Page title="Platform settings" description="Switches that apply to every workspace.">
      {!editable && <Banner tone="info">Only a super admin can change these settings.</Banner>}
      <QueryState query={settings} skeleton={<PageSkeleton />}>
        {(s) => {
          const disabled = s.disabledConnectors.filter((c): c is ConnectorCode => connectorCodes.includes(c as ConnectorCode));
          return (
            <div className="grid gap-5 xl:grid-cols-2">
              <Panel title="Platform">
                <div className="flex flex-col gap-5">
                  {flags.map(([key, name, description]) => (
                    <Switch key={key} label={name} description={description} checked={s[key]} disabled={!editable} onCheckedChange={(on) => change({ [key]: on }, name, on)} />
                  ))}
                </div>
              </Panel>
              <Panel title="Connectors" description="A disabled connector stops collecting for every workspace.">
                <div className="flex flex-col gap-4">
                  {connectorCodes.map((code) => {
                    const on = !disabled.includes(code);
                    return (
                      <div key={code} className="flex items-center gap-3">
                        <Icon icon={sourceInfo(code).icon} size={18} className="text-fg-muted" />
                        <Switch
                          className="flex-1"
                          label={sourceLabel(code)}
                          checked={on}
                          disabled={!editable}
                          onCheckedChange={(next) => change({ disabledConnectors: next ? disabled.filter((c) => c !== code) : [...disabled, code] }, sourceLabel(code), next)}
                        />
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </div>
          );
        }}
      </QueryState>
      {dialog.element}
    </Page>
  );
}
