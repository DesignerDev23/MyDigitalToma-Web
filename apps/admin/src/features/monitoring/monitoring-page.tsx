import { isUuid } from '@mdt/api';
import { Badge, Banner, Button, Card, IconTile, ListSkeleton, SkeletonBlock, sourceInfo, Switch, Timeline, useToast } from '@mdt/ui';
import { Eraser, Pencil, Plus, RotateCw, Stethoscope, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useEndpoint, type Row } from '../../api/hooks';
import { AdminTable, scoped, type Cols } from '../../components/admin-table';
import { useDialog } from '../../components/form';
import { CardsLoading, Cell, DetailDrawer, Details, ExternalLinkTo, Facts, IdText, OpenButton, OrgLink, Panel, RowMenu, Status, UserLink, YesNo } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { formatNumber, isRunning, label, options, plural, sourceLabel, toneOf, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';
import { connectorOptions } from '../../lib/options';

const runStatuses = options(['pending', 'running', 'completed', 'failed']);

export function ConnectorsPage() {
  const access = useCan();
  const dialog = useDialog();
  const toast = useToast();
  const connectors = useEndpoint('connectors');
  const health = useEndpoint('connectorHealth');
  const refresh = ['connectors', 'connectorHealth', 'settings'] as const;
  return (
    <Page
      title="Connectors"
      description="The sources every workspace collects from."
      actions={access.call('clearCache') && <Button variant="secondary" icon={Eraser} onClick={() => dialog.open({ endpoint: 'clearCache', title: 'Clear the fetch cache', description: 'The next collection fetches fresh results from the provider.', fields: [{ name: 'connector', label: 'Connector', kind: 'select', options: connectorOptions, optional: true, placeholder: 'All connectors', wide: true }], submit: 'Clear cache', success: (r) => `${plural(r.removed, 'cached result')} removed` })}>Clear cache</Button>}
    >
      <QueryState query={connectors} skeleton={<CardsLoading count={6} />}>
        {(list) => (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {list.map((c) => {
              const info = sourceInfo(c.code);
              return (
                <Card key={c.code} as="article" className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <IconTile icon={info.icon} active={c.enabled} />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-card-title">{info.label}</h2>
                      <p className="text-label text-fg-muted">{c.configured ? 'Configured' : 'Not configured'}</p>
                    </div>
                    {access.call('setConnector') ? (
                      <Switch hideLabel label={`${info.label} enabled`} checked={c.enabled} onCheckedChange={(enabled) => dialog.open({ endpoint: 'setConnector', id: c.code, base: { enabled }, title: `${enabled ? 'Turn on' : 'Turn off'} ${info.label}?`, description: 'This affects every workspace on the platform.', submit: enabled ? 'Turn on' : 'Turn off', destructive: !enabled, success: `${info.label} ${enabled ? 'on' : 'off'}`, invalidates: [...refresh] })} />
                    ) : (
                      <YesNo value={c.enabled} yes="On" no="Off" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.health ? <Status value={c.health.status} /> : <Badge>Not checked</Badge>}
                    {c.health?.checked_at && <span className="text-label text-fg-muted">{when(c.health.checked_at)}</span>}
                  </div>
                  {c.health?.message && <p className="text-label break-words text-fg-soft">{c.health.message}</p>}
                  {access.call('checkConnector') && (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={Stethoscope}
                      className="mt-auto self-start"
                      aria-label={`Check ${info.label}`}
                      onClick={() =>
                        dialog.open({
                          endpoint: 'checkConnector',
                          id: c.code,
                          title: `Check ${info.label}`,
                          description: 'Runs a live check. This can take a minute.',
                          fields: [{ name: 'organizationId', label: 'Workspace', kind: 'org', optional: true, wide: true, hint: 'Defaults to the oldest workspace.' }],
                          submit: 'Run check',
                          invalidates: [...refresh],
                          onDone: (r) => (r.status === 'connected' ? toast.success : toast.info)(`${info.label}: ${label(r.status)}`, r.message ?? undefined),
                        })
                      }
                    >
                      Check
                    </Button>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </QueryState>
      <Panel title="Health checks">
        <QueryState query={health} compact skeleton={<SkeletonBlock><ListSkeleton rows={3} /></SkeletonBlock>}>
          {(rows) => <Timeline items={rows.map((h) => ({ id: h.connector_code, title: `${sourceLabel(h.connector_code)}: ${label(h.status)}`, description: h.message, time: when(h.checked_at), dateTime: h.checked_at ?? undefined, tone: toneOf(h.status) }))} empty={<p className="text-fg-muted">No checks have run yet.</p>} />}
        </QueryState>
      </Panel>
      {dialog.element}
    </Page>
  );
}

export function RunDrawer({ id, onClose, onOpen }: { id: string; onClose: () => void; onOpen: (id: string) => void }) {
  const access = useCan();
  const dialog = useDialog();
  const run = useEndpoint('run', { id }, { refetchInterval: (q) => (isRunning(q.state.data?.status) ? 5000 : false) });
  const r = run.data;
  return (
    <>
      <DetailDrawer
        open
        onClose={onClose}
        title="Collection run"
        wide
        footer={r && !isRunning(r.status) && access.call('retryRun') ? <Button icon={RotateCw} onClick={() => dialog.open({ endpoint: 'retryRun', id, title: 'Start a new run?', description: 'Starts a new collection run for this workspace.', submit: 'Start run', success: 'Collection run started', invalidates: ['runs'], onDone: (n) => onOpen(n.id) })}>Retry</Button> : undefined}
      >
        <QueryState query={run} compact skeleton={<SkeletonBlock><ListSkeleton rows={4} /></SkeletonBlock>}>
          {(d) => (
            <>
              <Facts items={[['Workspace', <OrgLink key="o" id={d.organization_id} name={d.organization_name} />], ['Status', <Status key="s" value={d.status} />], ['Trigger', label(d.trigger)], ['Mentions saved', formatNumber(d.mentions_saved)], ['Started', when(d.started_at)], ['Finished', when(d.finished_at)]]} />
              {d.error_message && <Banner tone="error">{d.error_message}</Banner>}
              <div>
                <h3 className="mb-3 font-semibold text-fg">Logs</h3>
                <Timeline items={d.logs.map((l) => ({ id: l.id, title: l.connector_code ? sourceLabel(l.connector_code) : label(l.level), description: <span className="break-words">{l.message}</span>, time: when(l.created_at), dateTime: l.created_at, tone: l.level === 'error' ? 'negative' : l.level.startsWith('warn') ? 'warning' : 'info' }))} empty={<p className="text-fg-muted">No logs yet.</p>} />
              </div>
              <IdText id={d.id} />
            </>
          )}
        </QueryState>
      </DetailDrawer>
      {dialog.element}
    </>
  );
}

export function RunsTable({ organizationId }: { organizationId?: string }) {
  const [params, setParams] = useSearchParams();
  const raw = params.get('run');
  const open = isUuid(raw) ? raw : null;
  const setOpen = (id: string | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (id) n.set('run', id);
      else n.delete('run');
      return n;
    }, { replace: true });
  const columns: Cols<'runs'> = [
    { id: 'created', header: 'Run', cell: (r) => <Cell main={<OpenButton onClick={() => setOpen(r.id)}>{when(r.created_at)}</OpenButton>} sub={label(r.trigger)} /> },
    ...(organizationId ? [] : [{ id: 'org', header: 'Workspace', cell: (r: Row<'runs'>) => <OrgLink id={r.organization_id} name={r.organization_name} /> }]),
    { id: 'status', header: 'Status', cell: (r) => <Status value={r.status} /> },
    { id: 'saved', header: 'Mentions', align: 'right', cell: (r) => formatNumber(r.mentions_saved) },
    { id: 'error', header: 'Error', hideBelow: 'lg', className: 'max-w-72', cell: (r) => <span className="line-clamp-2 text-label text-fg-soft">{r.error_message ?? '—'}</span> },
  ];
  return (
    <>
      <AdminTable endpoint="runs" caption="Collection runs" statuses={runStatuses} columns={columns} onRowClick={(r) => setOpen(r.id)} empty="No collection runs" {...scoped(organizationId, 'run')} />
      {open && <RunDrawer key={open} id={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </>
  );
}

export function RunsPage() {
  return (
    <Page title="Collection runs" description="Collection activity across workspaces.">
      <RunsTable />
    </Page>
  );
}

export function FeedsPage() {
  const access = useCan();
  const dialog = useDialog();
  return (
    <Page
      title="RSS feeds"
      description="Curated feeds shared across the platform."
      actions={access.call('createFeed') && <Button icon={Plus} onClick={() => dialog.open({ endpoint: 'createFeed', title: 'Add an RSS feed', fields: [{ name: 'url', label: 'Feed URL', kind: 'url', wide: true, placeholder: 'https://' }, { name: 'title', label: 'Title', optional: true, wide: true }], submit: 'Add feed', success: 'Feed added', invalidates: ['feeds'] })}>Add feed</Button>}
    >
      <AdminTable
        endpoint="feeds"
        caption="RSS feeds"
        empty="No RSS feeds"
        columns={[
          { id: 'title', header: 'Feed', className: 'max-w-96', cell: (f) => <Cell main={f.title || f.url} sub={<ExternalLinkTo href={f.url} className="min-h-6 break-all">{f.url}</ExternalLinkTo>} /> },
          { id: 'status', header: 'Status', cell: (f) => <YesNo value={f.enabled} yes="On" no="Off" /> },
          { id: 'fetched', header: 'Last fetched', hideBelow: 'md', cell: (f) => when(f.last_fetched_at) },
          { id: 'error', header: 'Last error', hideBelow: 'lg', className: 'max-w-72', cell: (f) => (f.last_error ? <Details text={f.last_error} summary="Show error" /> : '—') },
          {
            id: 'actions',
            header: 'Actions',
            align: 'right',
            cell: (f) =>
              access.call('updateFeed') && (
                <RowMenu
                  label={f.title || f.url}
                  items={[
                    { label: 'Rename', icon: Pencil, onSelect: () => dialog.open({ endpoint: 'updateFeed', id: f.id, title: 'Rename feed', fields: [{ name: 'title', label: 'Title', initial: f.title, wide: true }], submit: 'Save', success: 'Feed updated', invalidates: ['feeds'] }) },
                    { label: f.enabled ? 'Turn off' : 'Turn on', onSelect: () => dialog.open({ endpoint: 'updateFeed', id: f.id, base: { enabled: !f.enabled }, title: `${f.enabled ? 'Turn off' : 'Turn on'} this feed?`, description: f.title || f.url, submit: f.enabled ? 'Turn off' : 'Turn on', destructive: f.enabled, success: 'Feed updated', invalidates: ['feeds'] }) },
                    { label: 'Delete', icon: Trash2, danger: true, onSelect: () => dialog.open({ endpoint: 'deleteFeed', id: f.id, title: 'Delete this feed?', description: f.title || f.url, submit: 'Delete feed', destructive: true, success: 'Feed deleted', invalidates: ['feeds'] }) },
                  ]}
                />
              ),
          },
        ]}
      />
      {dialog.element}
    </Page>
  );
}

export function SmartSearchesPage() {
  const [open, setOpen] = useState<Row<'smartSearches'> | null>(null);
  return (
    <Page title="Smart searches" description="Smart searches run by customers.">
      <AdminTable
        endpoint="smartSearches"
        caption="Smart searches"
        statuses={runStatuses}
        onRowClick={setOpen}
        empty="No smart searches"
        columns={[
          { id: 'query', header: 'Query', className: 'max-w-80', cell: (s) => <Cell main={<OpenButton onClick={() => setOpen(s)}>{s.query || 'Smart search'}</OpenButton>} sub={s.sites.join(', ')} /> },
          { id: 'org', header: 'Workspace', cell: (s) => <OrgLink id={s.organization_id} /> },
          { id: 'status', header: 'Status', cell: (s) => <Status value={s.status} /> },
          { id: 'saved', header: 'Mentions', align: 'right', hideBelow: 'md', cell: (s) => formatNumber(s.mentions_saved) },
          { id: 'created', header: 'Created', hideBelow: 'lg', cell: (s) => when(s.created_at) },
        ]}
      />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={open.query || 'Smart search'}>
          <Facts items={[['Workspace', <OrgLink key="o" id={open.organization_id} />], ['Status', <Status key="s" value={open.status} />], ['Provider', label(open.provider)], ['Mentions saved', formatNumber(open.mentions_saved)], ['Created by', <UserLink key="u" id={open.created_by} />], ['Created', when(open.created_at)], ['Started', when(open.started_at)], ['Finished', when(open.finished_at)]]} />
          <div className="flex flex-wrap gap-1.5">{open.sites.map((s) => <Badge key={s} tone="info">{s}</Badge>)}</div>
          {open.error_message && <Banner tone="error">{open.error_message}</Banner>}
        </DetailDrawer>
      )}
    </Page>
  );
}

export function CompetitorsTable({ organizationId }: { organizationId?: string }) {
  const access = useCan();
  const dialog = useDialog();
  const columns: Cols<'competitors'> = [
    { id: 'name', header: 'Competitor', cell: (c) => <Cell main={c.name} sub={c.phrases.join(', ')} /> },
    ...(organizationId ? [] : [{ id: 'org', header: 'Workspace', cell: (c: Row<'competitors'>) => <OrgLink id={c.organization_id} name={c.organization_name} /> }]),
    { id: 'status', header: 'Status', cell: (c) => <YesNo value={c.enabled} yes="On" no="Off" /> },
    { id: 'mentions', header: 'Mentions', align: 'right', hideBelow: 'md', cell: (c) => formatNumber(c.mentions) },
    { id: 'last', header: 'Last collected', hideBelow: 'lg', cell: (c) => when(c.last_collected_at) },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (c) => c.enabled && access.call('disableCompetitor') && <Button size="sm" variant="ghost" onClick={() => dialog.open({ endpoint: 'disableCompetitor', id: c.id, title: `Disable ${c.name}?`, description: 'Collection for this competitor stops.', submit: 'Disable competitor', destructive: true, emails: true, success: 'Competitor disabled', invalidates: ['competitors'] })}>Disable</Button>,
    },
  ];
  return (
    <>
      <AdminTable endpoint="competitors" caption="Competitors" columns={columns} empty="No competitors" {...scoped(organizationId, 'comp')} />
      {dialog.element}
    </>
  );
}

export function CompetitorsPage() {
  return (
    <Page title="Competitors" description="Competitors tracked by workspaces.">
      <CompetitorsTable />
    </Page>
  );
}
