import { isUuid } from '@mdt/api';
import { Button, Input } from '@mdt/ui';
import { useState } from 'react';
import type { Row } from '../../api/hooks';
import { AdminTable, SearchFilter, scoped, useListParams, type Cols } from '../../components/admin-table';
import { Cell, DetailDrawer, Facts, IdText, JsonView, OpenButton, OrgLink, Status, UserLink } from '../../components/kit';
import { UserPicker } from '../../components/pickers';
import { Page } from '../../components/states';
import { isoToLagosInput, label, lagosInputToIso, options, shortId, when } from '../../lib/format';

type Entry = Row<'searchAudit'>;
const validIso = (v: string | undefined) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : undefined);

function Actor({ entry }: { entry: Entry }) {
  if (entry.actor_type === 'user' && entry.actor_id) return <UserLink id={entry.actor_id} />;
  return <span>{label(entry.actor_type)}{entry.actor_id ? ` ${shortId(entry.actor_id)}` : ''}</span>;
}

export function AuditTable({ organizationId }: { organizationId?: string }) {
  const scope = scoped(organizationId, 'audit');
  const params = useListParams(scope.prefix ?? '');
  const [open, setOpen] = useState<Entry | null>(null);
  const action = params.get('action')?.slice(0, 120);
  const actor = params.get('actorId');
  const from = validIso(params.get('from'));
  const to = validIso(params.get('to'));
  const extra = { action, actorId: isUuid(actor) ? actor : undefined, from, to };
  const columns: Cols<'searchAudit'> = [
    { id: 'action', header: 'Action', cell: (e) => <Cell main={<OpenButton onClick={() => setOpen(e)}>{e.action}</OpenButton>} sub={e.resource_type ? label(e.resource_type) : undefined} /> },
    { id: 'actor', header: 'Actor', cell: (e) => <Actor entry={e} /> },
    ...(organizationId ? [] : [{ id: 'org', header: 'Workspace', hideBelow: 'md' as const, cell: (e: Entry) => <OrgLink id={e.organization_id} /> }]),
    { id: 'ip', header: 'IP', hideBelow: 'lg', cell: (e) => e.ip ?? '—' },
    { id: 'created', header: 'When', cell: (e) => when(e.created_at) },
  ];
  return (
    <>
      <AdminTable
        endpoint="searchAudit"
        caption="Audit log"
        columns={columns}
        onRowClick={setOpen}
        extra={extra}
        empty="No audit entries"
        {...scope}
        filters={
          <>
            <div className="w-full sm:w-56"><SearchFilter value={action} label="Filter by action" onChange={(v) => params.set({ action: v })} /></div>
            <UserPicker className="w-full sm:w-56" clearable ariaLabel="Actor" placeholder="Any actor" value={extra.actorId} onChange={(v) => params.set({ actorId: v })} />
            <label className="flex w-full items-center gap-2 text-label text-fg-soft sm:w-auto">From<Input type="datetime-local" value={isoToLagosInput(from)} onChange={(e) => params.set({ from: lagosInputToIso(e.target.value) })} /></label>
            <label className="flex w-full items-center gap-2 text-label text-fg-soft sm:w-auto">To<Input type="datetime-local" value={isoToLagosInput(to)} onChange={(e) => params.set({ to: lagosInputToIso(e.target.value) })} /></label>
          </>
        }
      />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={open.action} description={when(open.created_at)} footer={open.actor_id ? <Button variant="secondary" onClick={() => { params.set({ actorId: open.actor_id! }); setOpen(null); }}>Show this actor's activity</Button> : undefined}>
          <Facts
            items={[
              ['Workspace', <OrgLink key="o" id={open.organization_id} />],
              ['Actor', <Actor key="a" entry={open} />],
              ['Resource', label(open.resource_type)],
              ['Resource ID', open.resource_id && <IdText key="r" id={open.resource_id} />],
              ['Actor ID', open.actor_id && <IdText key="i" id={open.actor_id} />],
              ['IP address', open.ip],
            ]}
          />
          <div>
            <h3 className="mb-1 font-semibold text-fg">Metadata</h3>
            <JsonView value={open.metadata} summary="Metadata" open />
          </div>
        </DetailDrawer>
      )}
    </>
  );
}

export function AuditPage() {
  return (
    <Page title="Audit log" description="Actions taken by customers, staff and the system.">
      <AuditTable />
    </Page>
  );
}

export function LoginsPage() {
  return (
    <Page title="Login attempts" description="Customer and staff sign-in attempts.">
      <AdminTable
        endpoint="loginAttempts"
        caption="Login attempts"
        search="Search email"
        statusLabel="Type"
        statuses={options(['customer', 'platform', 'failed'])}
        empty="No login attempts"
        columns={[
          { id: 'email', header: 'Email', cell: (l) => <Cell main={l.email ?? '—'} sub={<>{label(l.actor_type)}<span className="block md:hidden">{when(l.created_at)}</span></>} /> },
          { id: 'result', header: 'Result', cell: (l) => <Status value={l.succeeded ? 'succeeded' : 'failed'} /> },
          { id: 'ip', header: 'IP', hideBelow: 'md', cell: (l) => l.ip ?? '—' },
          { id: 'created', header: 'When', hideBelow: 'md', cell: (l) => when(l.created_at) },
        ]}
      />
    </Page>
  );
}
