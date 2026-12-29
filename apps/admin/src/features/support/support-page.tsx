import { Banner, Button, ListSkeleton, SentimentChip, SkeletonBlock, StateView } from '@mdt/ui';
import { Eye, LifeBuoy, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useEndpoint, type Row } from '../../api/hooks';
import { AdminTable } from '../../components/admin-table';
import { reasonField, useDialog } from '../../components/form';
import { Cell, DetailDrawer, OrgLink, Panel, Status, useNow, useOrgName } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { duration, formatNumber, shortId, sourceLabel, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';
import { useStaff } from '../../session/session-provider';

type Grant = Row<'grants'>;
export const grantStatus = (g: Grant, now = Date.now()) => (g.revoked_at ? 'revoked' : Date.parse(g.expires_at) <= now ? 'expired' : 'active');

export function useGrantDialog() {
  const dialog = useDialog();
  const request = (organizationId?: string, onDone?: (g: Grant) => void) =>
    dialog.open({
      endpoint: 'createGrant',
      title: 'Request support access',
      description: 'Access is temporary and every view is recorded in the audit log.',
      base: organizationId ? { organizationId } : undefined,
      fields: organizationId ? [reasonField] : [{ name: 'organizationId', label: 'Workspace', kind: 'org', wide: true }, reasonField],
      submit: 'Grant access',
      success: 'Support access granted',
      emails: 'Workspace owners and admins are emailed that support accessed their workspace.',
      invalidates: ['grants', 'organization'],
      onDone: (g) => onDone?.(g),
    });
  return { request, element: dialog.element };
}

/** The signed-in support member's live grant for a workspace. */
export function useGrant(organizationId: string) {
  const staff = useStaff();
  const now = useNow(1000);
  const grants = useEndpoint('grants', {}, { enabled: staff.role === 'support' });
  const grant = grants.data?.find((g) => g.organization_id === organizationId && grantStatus(g, now) === 'active');
  return { grants, grant, remaining: grant ? (Date.parse(grant.expires_at) - now) / 1000 : 0 };
}

export function GrantCountdown({ remaining, onRevoke }: { remaining: number; onRevoke?: () => void }) {
  return (
    <Banner tone={remaining < 60 ? 'warning' : 'info'} title={`Support access ends in ${duration(remaining)}`} action={onRevoke && <Button size="sm" variant="secondary" onClick={onRevoke}>End access</Button>}>
      Workspace data is hidden when access expires.
    </Banner>
  );
}

export function Snapshot({ organizationId }: { organizationId: string }) {
  const access = useCan();
  const dialog = useDialog();
  const [removed, setRemoved] = useState<string[]>([]);
  // Each view is audited, so this is fetched once when opened.
  const snapshot = useEndpoint('snapshot', { id: organizationId }, { staleTime: Infinity, gcTime: 0, retry: false, uncancellable: true, refetchOnReconnect: false, refetchOnWindowFocus: false });
  return (
    <QueryState query={snapshot} compact skeleton={<SkeletonBlock label="Loading snapshot"><ListSkeleton rows={4} /></SkeletonBlock>}>
      {(s) => {
        const mentions = s.mentions.filter((m) => !removed.includes(m.id));
        return (
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="mb-2 font-semibold text-fg">Recent mentions</h3>
              {!mentions.length && <p className="text-fg-muted">No mentions yet.</p>}
              <ul className="divide-y">
                {mentions.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-medium break-words text-fg">{m.title || 'Untitled mention'}</p>
                      {m.excerpt && <p className="mt-1 line-clamp-3 text-label break-words text-fg-soft">{m.excerpt}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-label text-fg-muted">
                        <SentimentChip sentiment={m.sentiment} />
                        <span>{sourceLabel(m.source)} · {when(m.published_at)}</span>
                      </div>
                    </div>
                    {access.call('deleteMention') && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Trash2}
                        aria-label={`Delete mention ${m.title || m.id}`}
                        onClick={() =>
                          dialog.open({ endpoint: 'deleteMention', id: organizationId, sub: m.id, title: 'Delete this mention?', description: 'The mention is permanently removed from the workspace.', fields: [reasonField], submit: 'Delete mention', destructive: true, success: 'Mention deleted', onDone: () => setRemoved((r) => [...r, m.id]) })
                        }
                      >
                        Delete
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-fg">Recent collection runs</h3>
              {!s.runs.length && <p className="text-fg-muted">No runs yet.</p>}
              <ul className="divide-y">
                {s.runs.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Status value={r.status} />
                    <span className="text-label text-fg-soft">{formatNumber(r.mentions_saved)} mentions · {when(r.created_at)}</span>
                  </li>
                ))}
              </ul>
            </div>
            {dialog.element}
          </div>
        );
      }}
    </QueryState>
  );
}

export function SnapshotPanel({ organizationId }: { organizationId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Panel title="Support snapshot" description="The latest mentions and collection runs. Opening it is recorded in the audit log." action={<Button size="sm" variant="secondary" icon={Eye} onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Hide snapshot' : 'Open snapshot'}</Button>}>
      {open ? <Snapshot organizationId={organizationId} /> : <p className="text-fg-muted">Hidden until you open it.</p>}
    </Panel>
  );
}

function SnapshotDrawer({ organizationId, onClose, onRequest }: { organizationId: string; onClose: () => void; onRequest: () => void }) {
  const staff = useStaff();
  const name = useOrgName(organizationId);
  const { grant, remaining } = useGrant(organizationId);
  const allowed = staff.role === 'super_admin' || !!grant;
  return (
    <DetailDrawer open onClose={onClose} title={name ?? `Workspace ${shortId(organizationId)}`} description="Support snapshot" wide>
      {allowed ? (
        <>
          {grant && <GrantCountdown remaining={remaining} />}
          <Snapshot organizationId={organizationId} />
        </>
      ) : (
        <StateView kind="forbidden" compact title="Support access has ended" description="Request access again to see this workspace." action={<Button onClick={onRequest}>Request access again</Button>} />
      )}
    </DetailDrawer>
  );
}

export function SupportPage() {
  const staff = useStaff();
  const now = useNow(1000);
  const grantDialog = useGrantDialog();
  const dialog = useDialog();
  const staffList = useEndpoint('staff');
  const [viewing, setViewing] = useState<string | null>(null);
  const staffName = (id: string | null) => (id === staff.id ? 'You' : (staffList.data?.find((s) => s.id === id)?.full_name ?? (id ? shortId(id) : '—')));

  return (
    <Page
      title="Support access"
      description={staff.role === 'super_admin' ? 'Temporary access grants across the team.' : 'Your temporary access grants.'}
      actions={<Button icon={LifeBuoy} onClick={() => grantDialog.request(undefined, (g) => setViewing(g.organization_id))}>Request access</Button>}
    >
      <AdminTable
        endpoint="grants"
        caption="Support access grants"
        empty="No support access grants"
        columns={[
          { id: 'org', header: 'Workspace', cell: (g) => <Cell main={<OrgLink id={g.organization_id} />} sub={g.reason} /> },
          { id: 'staff', header: 'Staff', hideBelow: 'md', cell: (g) => staffName(g.staff_id) },
          { id: 'status', header: 'Status', cell: (g) => { const s = grantStatus(g, now); return <Status value={s} text={s === 'active' ? `${duration((Date.parse(g.expires_at) - now) / 1000)} left` : undefined} />; } },
          { id: 'created', header: 'Created', hideBelow: 'lg', cell: (g) => when(g.created_at) },
          {
            id: 'actions',
            header: 'Actions',
            align: 'right',
            cell: (g) => {
              const active = grantStatus(g, now) === 'active';
              return (
                <div className="flex flex-wrap justify-end gap-2">
                  {(active || staff.role === 'super_admin') && <Button size="sm" variant="secondary" onClick={() => setViewing(g.organization_id)}>View</Button>}
                  {active && <Button size="sm" variant="ghost" onClick={() => dialog.open({ endpoint: 'revokeGrant', id: g.id, title: 'Revoke this access?', description: 'The grant ends immediately.', submit: 'Revoke', destructive: true, success: 'Access revoked', invalidates: ['grants'] })}>Revoke</Button>}
                  {!active && staff.role === 'support' && <Button size="sm" variant="ghost" onClick={() => grantDialog.request(g.organization_id, (n) => setViewing(n.organization_id))}>Request again</Button>}
                </div>
              );
            },
          },
        ]}
      />
      {viewing && <SnapshotDrawer organizationId={viewing} onClose={() => setViewing(null)} onRequest={() => grantDialog.request(viewing)} />}
      {grantDialog.element}
      {dialog.element}
    </Page>
  );
}
