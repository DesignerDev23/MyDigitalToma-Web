import { Button } from '@mdt/ui';
import { Link, useNavigate } from 'react-router';
import type { Row } from '../../api/hooks';
import { AdminTable } from '../../components/admin-table';
import { useDialog } from '../../components/form';
import { Cell, linkClass, OrgLink, Status } from '../../components/kit';
import { Page } from '../../components/states';
import { date, label, options, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';

export const activeStatuses = options(['active', 'suspended']);

export function WorkspacesPage() {
  const navigate = useNavigate();
  const support = useCan().role === 'support';
  const hidden = <span className="text-fg-muted">Not available</span>;
  return (
    <Page title="Workspaces" description="Every customer workspace on the platform.">
      <AdminTable
        endpoint="searchOrganizations"
        caption="Workspaces"
        search="Search name or slug"
        statuses={activeStatuses}
        onRowClick={(o) => void navigate(`/workspaces/${o.id}`)}
        empty="No workspaces yet"
        columns={[
          { id: 'name', header: 'Workspace', cell: (o) => <Cell main={<Link className={linkClass} to={`/workspaces/${o.id}`}>{o.name}</Link>} sub={o.slug} /> },
          { id: 'status', header: 'Status', cell: (o) => <Status value={o.status} /> },
          { id: 'plan', header: 'Plan', hideBelow: 'md', cell: (o) => (support && !o.plan_code ? hidden : label(o.plan_code)) },
          { id: 'sub', header: 'Subscription', hideBelow: 'md', cell: (o) => (support && !o.subscription_status ? hidden : <Status value={o.subscription_status} />) },
          { id: 'country', header: 'Country', hideBelow: 'lg', cell: (o) => o.country_code ?? '—' },
          { id: 'created', header: 'Created', hideBelow: 'lg', cell: (o) => date(o.created_at) },
        ]}
      />
    </Page>
  );
}

export function invitationStatus(i: Pick<Row<'invitations'>, 'accepted_at' | 'revoked_at' | 'expires_at'>, now = Date.now()) {
  if (i.accepted_at) return 'accepted';
  if (i.revoked_at) return 'revoked';
  return Date.parse(i.expires_at) <= now ? 'expired' : 'pending';
}

export function InvitationsTable({ organizationId }: { organizationId?: string }) {
  const dialog = useDialog();
  return (
    <>
      <AdminTable
        endpoint="invitations"
        caption="Invitations"
        fixed={organizationId ? { organizationId } : undefined}
        prefix={organizationId ? 'inv_' : ''}
        size={organizationId ? 20 : undefined}
        empty="No invitations"
        columns={[
          { id: 'email', header: 'Email', cell: (i) => <Cell main={i.email} sub={<>{label(i.role)}{!organizationId && <span className="block md:hidden"><OrgLink id={i.organization_id} /></span>}</>} /> },
          ...(organizationId ? [] : [{ id: 'org', header: 'Workspace', hideBelow: 'md' as const, cell: (i: Row<'invitations'>) => <OrgLink id={i.organization_id} /> }]),
          { id: 'status', header: 'Status', cell: (i) => <Status value={invitationStatus(i)} /> },
          { id: 'expires', header: 'Expires', hideBelow: 'md', cell: (i) => when(i.expires_at) },
          { id: 'created', header: 'Sent', hideBelow: 'lg', cell: (i) => when(i.created_at) },
          {
            id: 'actions',
            header: 'Actions',
            align: 'right',
            cell: (i) =>
              invitationStatus(i) === 'pending' && (
                <Button size="sm" variant="ghost" onClick={() => dialog.open({ endpoint: 'revokeInvitation', id: i.id, title: `Revoke the invitation for ${i.email}?`, description: 'The invitation link stops working.', submit: 'Revoke invitation', destructive: true, emails: true, success: 'Invitation revoked', invalidates: ['invitations'] })}>
                  Revoke
                </Button>
              ),
          },
        ]}
      />
      {dialog.element}
    </>
  );
}

export function InvitationsPage() {
  return (
    <Page title="Invitations" description="Invitations sent by workspaces.">
      <InvitationsTable />
    </Page>
  );
}
