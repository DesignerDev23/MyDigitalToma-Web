import type { PlatformEndpoint, PlatformResponse } from '@mdt/api/platform';
import { Badge, Button, DataTable, Dropdown } from '@mdt/ui';
import { ChevronDown, KeyRound, LockOpen, LogOut, MailCheck, Pencil, ShieldOff, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { AdminTable } from '../../components/admin-table';
import { reasonField, useDialog } from '../../components/form';
import { BackLink, Cell, Facts, IdText, OrgLink, Panel, Section, Status, UserLink, YesNo } from '../../components/kit';
import { Page, PageSkeleton, QueryState } from '../../components/states';
import { date, formatNumber, label, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';
import { activeStatuses } from '../workspaces/workspaces-page';

const locked = (until: string | null) => !!until && Date.parse(until) > Date.now();

export function UsersPage() {
  const navigate = useNavigate();
  const detail = useCan().call('user');
  return (
    <Page title="Users" description="Customer accounts across every workspace.">
      <AdminTable
        endpoint="searchUsers"
        caption="Users"
        search="Search name or email"
        statuses={activeStatuses}
        onRowClick={detail ? (u) => void navigate(`/users/${u.id}`) : undefined}
        empty="No users yet"
        columns={[
          { id: 'name', header: 'User', cell: (u) => <Cell main={<UserLink id={u.id}>{u.full_name || u.email}</UserLink>} sub={u.email} /> },
          { id: 'status', header: 'Status', cell: (u) => <span className="flex flex-wrap gap-1"><Status value={u.status} />{locked(u.locked_until) && <Badge tone="warning">Locked</Badge>}</span> },
          { id: 'verified', header: 'Email', hideBelow: 'md', cell: (u) => <YesNo value={!!u.email_verified_at} yes="Verified" no="Unverified" /> },
          { id: '2fa', header: 'Two-factor', hideBelow: 'md', cell: (u) => <YesNo value={u.totp_enabled} yes="On" no="Off" /> },
          { id: 'created', header: 'Joined', hideBelow: 'lg', cell: (u) => date(u.created_at) },
        ]}
      />
    </Page>
  );
}

type User = PlatformResponse<'user'>;
const after: PlatformEndpoint[] = ['user', 'searchUsers', 'users', 'organization'];

function UserDetail({ u }: { u: User }) {
  const navigate = useNavigate();
  const dialog = useDialog();
  const name = u.full_name || u.email;
  const act = (endpoint: 'verifyUserEmail' | 'unlockUser' | 'revokeUserSessions' | 'resetUser2fa' | 'sendUserPasswordReset', title: string, description: string, submit: string, success: string, destructive = false) =>
    dialog.open({ endpoint, id: u.id, title, description, submit, success, destructive, emails: 'The user is emailed automatically.', invalidates: after });
  return (
    <Page
      title={name}
      description={u.email}
      actions={
        <>
          <Button variant="secondary" icon={Pencil} onClick={() => dialog.open({ endpoint: 'updateUser', id: u.id, title: 'Edit user', fields: [{ name: 'fullName', label: 'Full name', initial: u.full_name, wide: true }], submit: 'Save', success: 'User updated', invalidates: after })}>Edit</Button>
          <Dropdown
            trigger={<Button variant="secondary" iconRight={ChevronDown}>Actions</Button>}
            items={[
              ...(!u.email_verified_at ? [{ label: 'Verify email', icon: MailCheck, onSelect: () => act('verifyUserEmail', 'Verify this email?', `${u.email} is marked as verified.`, 'Verify email', 'Email verified') }] : []),
              { label: 'Unlock account', icon: LockOpen, onSelect: () => act('unlockUser', 'Unlock this account?', 'Clears failed sign-in attempts.', 'Unlock', 'Account unlocked') },
              { label: 'Send password reset', icon: KeyRound, onSelect: () => act('sendUserPasswordReset', 'Send a password reset?', `A reset link is sent to ${u.email}.`, 'Send reset', 'Password reset sent') },
              { label: 'Sign out everywhere', icon: LogOut, danger: true, onSelect: () => act('revokeUserSessions', 'Sign this user out everywhere?', 'All of their sessions end now.', 'Sign out', 'Sessions revoked', true) },
              ...(u.totp_enabled ? [{ label: 'Reset two-factor', icon: ShieldOff, danger: true, onSelect: () => act('resetUser2fa', 'Reset two-factor sign-in?', 'Two-factor is turned off and the user is signed out.', 'Reset two-factor', 'Two-factor reset', true) }] : []),
              'separator' as const,
              u.status === 'suspended'
                ? { label: 'Restore user', onSelect: () => dialog.open({ endpoint: 'setUserStatus', id: u.id, base: { status: 'active' }, title: `Restore ${name}?`, description: 'They can sign in again.', submit: 'Restore', emails: true, success: 'User restored', invalidates: after }) }
                : { label: 'Suspend user', danger: true, onSelect: () => dialog.open({ endpoint: 'setUserStatus', id: u.id, base: { status: 'suspended' }, title: `Suspend ${name}?`, description: 'They are signed out and cannot sign in.', submit: 'Suspend', destructive: true, emails: true, success: 'User suspended', invalidates: after }) },
              { label: 'Delete user', icon: Trash2, danger: true, onSelect: () => dialog.open({ endpoint: 'deleteUser', id: u.id, title: `Delete ${name}?`, description: 'The account is permanently deleted. Users who still own a workspace cannot be deleted.', confirmText: u.email, fields: [reasonField], submit: 'Delete user', destructive: true, emails: true, success: 'User deleted', invalidates: ['searchUsers', 'users', 'organization', 'metrics'], onDone: () => void navigate('/users', { replace: true }) }) },
            ]}
          />
        </>
      }
    >
      <Panel title="Account">
        <Facts
          className="lg:grid-cols-3"
          items={[
            ['Status', <Status key="s" value={u.status} />],
            ['Email verified', u.email_verified_at ? when(u.email_verified_at) : 'Not verified'],
            ['Two-factor', <YesNo key="t" value={u.totp_enabled} yes="On" no="Off" />],
            ['Failed sign-ins', formatNumber(u.failed_login_count)],
            ['Locked until', locked(u.locked_until) ? when(u.locked_until) : 'Not locked'],
            ['Joined', when(u.created_at)],
            ['User ID', <IdText key="i" id={u.id} />],
          ]}
        />
      </Panel>
      <Section title="Workspaces">
        <DataTable caption="Memberships" rows={u.memberships} rowKey={(m) => m.id} columns={[{ id: 'o', header: 'Workspace', cell: (m) => <OrgLink id={m.organization_id} name={m.organization_name} /> }, { id: 'r', header: 'Role', cell: (m) => label(m.role) }, { id: 's', header: 'Status', cell: (m) => <Status value={m.status} /> }]} />
      </Section>
      <Section title="Active sessions">
        <DataTable
          caption="Active sessions"
          rows={u.sessions}
          rowKey={(s) => s.id}
          columns={[
            { id: 'ua', header: 'Device', className: 'max-w-96', cell: (s) => <span className="line-clamp-2 break-words">{s.user_agent ?? 'Unknown device'}</span> },
            { id: 'ip', header: 'IP', hideBelow: 'md', cell: (s) => s.ip ?? '—' },
            { id: 'last', header: 'Last used', cell: (s) => when(s.last_used_at ?? s.created_at) },
            { id: 'exp', header: 'Expires', hideBelow: 'lg', cell: (s) => when(s.expires_at) },
          ]}
        />
      </Section>
      {dialog.element}
    </Page>
  );
}

export function UserPage() {
  const { id = '' } = useParams();
  const user = useEndpoint('user', { id });
  return (
    <>
      <BackLink to="/users">Users</BackLink>
      <QueryState query={user} skeleton={<PageSkeleton />}>{(u) => <UserDetail u={u} />}</QueryState>
    </>
  );
}
