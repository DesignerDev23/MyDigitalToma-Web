import { Badge, Button, Dialog, isValidPassword } from '@mdt/ui';
import { Copy, KeyRound, LockOpen, LogOut, Pencil, Plus, ShieldOff, Trash2, UserCog, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import type { Row } from '../../api/hooks';
import { AdminTable } from '../../components/admin-table';
import { useDialog, type Values } from '../../components/form';
import { Cell, RowMenu, Status, useCopy, YesNo } from '../../components/kit';
import { Page } from '../../components/states';
import { date, label } from '../../lib/format';
import { staffRoleOptions } from '../../lib/options';
import { useSession, useStaff } from '../../session/session-provider';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function generatePassword(length = 16): string {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint32Array(length));
    const value = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
    if (isValidPassword(value)) return value;
  }
}

function PasswordTools({ form }: { form: UseFormReturn<Values> }) {
  const copy = useCopy();
  const value = String(useWatch({ control: form.control, name: 'password' }) ?? '');
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="soft" icon={Wand2} onClick={() => { form.setValue('password', generatePassword(), { shouldDirty: true }); form.clearErrors('password'); }}>Generate password</Button>
      <Button size="sm" variant="secondary" icon={Copy} disabled={!value} onClick={() => void copy(value, 'Password copied')}>Copy password</Button>
    </div>
  );
}

type Staff = Row<'staff'>;
const notice = 'The staff member is emailed automatically.';
const passwordHint = '12 to 128 characters with an uppercase letter, a lowercase letter and a number.';

export function StaffPage() {
  const me = useStaff();
  const { logout } = useSession();
  const dialog = useDialog();
  const copy = useCopy();
  const [issued, setIssued] = useState<{ email: string; password: string; created: boolean } | null>(null);

  const create = () =>
    dialog.open({
      endpoint: 'createStaff',
      title: 'Add staff member',
      description: 'No email is sent. Share the temporary password yourself. They set up two-factor on first sign-in.',
      fields: [
        { name: 'fullName', label: 'Full name' },
        { name: 'email', label: 'Email', kind: 'email' },
        { name: 'role', label: 'Role', kind: 'select', options: staffRoleOptions, initial: 'support', wide: true },
        { name: 'password', label: 'Temporary password', kind: 'password', hint: passwordHint, wide: true },
      ],
      extra: (form) => <PasswordTools form={form} />,
      submit: 'Add staff member',
      success: 'Staff member added',
      invalidates: ['staff'],
      onDone: (_, body) => setIssued({ email: String(body.email), password: String(body.password), created: true }),
    });

  const menu = (s: Staff) => {
    const self = s.id === me.id;
    const signOut = self ? () => void logout().catch(() => undefined) : undefined;
    return (
      <RowMenu
        label={s.full_name}
        items={[
          { label: 'Edit name', icon: Pencil, onSelect: () => dialog.open({ endpoint: 'updateStaffProfile', id: s.id, title: 'Edit name', fields: [{ name: 'fullName', label: 'Full name', initial: s.full_name, wide: true }], submit: 'Save', success: 'Name updated', invalidates: ['staff', 'authMe', 'me'] }) },
          !self && { label: 'Change role', icon: UserCog, onSelect: () => dialog.open({ endpoint: 'updateStaff', id: s.id, title: `Change role for ${s.full_name}`, description: 'They are signed out and get the new role on their next sign-in.', fields: [{ name: 'role', label: 'Role', kind: 'select', options: staffRoleOptions, initial: s.role, wide: true }], changedOnly: true, submit: 'Change role', success: 'Role changed', invalidates: ['staff'] }) },
          !self && { label: 'Set temporary password', icon: KeyRound, onSelect: () => dialog.open({ endpoint: 'updateStaffProfile', id: s.id, title: `Set a password for ${s.full_name}`, description: 'They are signed out everywhere.', emails: notice, fields: [{ name: 'password', label: 'Temporary password', kind: 'password', hint: passwordHint, wide: true }], transform: (b) => ({ password: b.password ?? '' }), extra: (form) => <PasswordTools form={form} />, submit: 'Set password', success: 'Password set', invalidates: ['staff'], onDone: (_, b) => setIssued({ email: s.email, password: String(b.password), created: false }) }) },
          { label: 'Unlock', icon: LockOpen, onSelect: () => dialog.open({ endpoint: 'unlockStaff', id: s.id, title: `Unlock ${s.full_name}?`, description: 'Clears failed sign-in attempts.', emails: notice, submit: 'Unlock', success: 'Staff member unlocked', invalidates: ['staff'] }) },
          { label: 'Sign out everywhere', icon: LogOut, danger: true, onSelect: () => dialog.open({ endpoint: 'revokeStaffSessions', id: s.id, title: self ? 'Sign yourself out everywhere?' : `Sign ${s.full_name} out everywhere?`, description: 'All sessions end now.', emails: notice, submit: 'Sign out', destructive: true, success: 'Sessions revoked', invalidates: ['staff'], onDone: signOut }) },
          s.totp_enabled && { label: 'Reset two-factor', icon: ShieldOff, danger: true, onSelect: () => dialog.open({ endpoint: 'resetStaff2fa', id: s.id, title: self ? 'Reset your two-factor?' : `Reset two-factor for ${s.full_name}?`, description: 'All sessions end and two-factor must be set up again on the next sign-in.', emails: notice, submit: 'Reset two-factor', destructive: true, success: 'Two-factor reset', invalidates: ['staff'], onDone: signOut }) },
          !self && 'separator',
          !self && (s.status === 'suspended'
            ? { label: 'Restore', onSelect: () => dialog.open({ endpoint: 'updateStaff', id: s.id, base: { status: 'active' }, title: `Restore ${s.full_name}?`, description: 'They can sign in again.', submit: 'Restore', success: 'Staff member restored', invalidates: ['staff'] }) }
            : { label: 'Suspend', danger: true, onSelect: () => dialog.open({ endpoint: 'updateStaff', id: s.id, base: { status: 'suspended' }, title: `Suspend ${s.full_name}?`, description: 'They are signed out and cannot sign in.', submit: 'Suspend', destructive: true, success: 'Staff member suspended', invalidates: ['staff'] }) }),
          !self && { label: 'Delete', icon: Trash2, danger: true, onSelect: () => dialog.open({ endpoint: 'deleteStaff', id: s.id, title: `Delete ${s.full_name}?`, description: 'This staff account is permanently deleted.', submit: 'Delete staff member', destructive: true, success: 'Staff member deleted', invalidates: ['staff'] }) },
        ]}
      />
    );
  };

  return (
    <Page title="Staff" description="People who can use this console." actions={<Button icon={Plus} onClick={create}>Add staff member</Button>}>
      <AdminTable
        endpoint="staff"
        caption="Staff"
        empty="No staff"
        columns={[
          { id: 'n', header: 'Staff member', cell: (s) => <Cell main={<span className="inline-flex flex-wrap items-center gap-2">{s.full_name}{s.id === me.id && <Badge tone="info">You</Badge>}</span>} sub={s.email} /> },
          { id: 'r', header: 'Role', cell: (s) => label(s.role) },
          { id: 's', header: 'Status', hideBelow: 'md', cell: (s) => <Status value={s.status} /> },
          { id: 't', header: 'Two-factor', hideBelow: 'md', cell: (s) => <YesNo value={s.totp_enabled} yes="On" no="Not set up" /> },
          { id: 'c', header: 'Added', hideBelow: 'lg', cell: (s) => date(s.created_at) },
          { id: 'a', header: 'Actions', align: 'right', cell: menu },
        ]}
      />
      {dialog.element}
      <Dialog open={!!issued} onOpenChange={(o) => !o && setIssued(null)} title="Share these sign-in details" description={issued?.created ? 'No email was sent. They set up two-factor on first sign-in.' : 'Share the new password securely.'} footer={<Button onClick={() => setIssued(null)}>Done</Button>}>
        {issued && (
          <div className="flex flex-col gap-3">
            <p className="text-fg-soft">{issued.email}</p>
            <code className="rounded-md bg-subtle p-3 font-mono break-all text-fg">{issued.password}</code>
            <div><Button variant="secondary" icon={Copy} onClick={() => void copy(issued.password, 'Password copied')}>Copy password</Button></div>
          </div>
        )}
      </Dialog>
    </Page>
  );
}
