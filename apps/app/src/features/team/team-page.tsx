import { zodResolver } from '@hookform/resolvers/zod';
import { roles, rules, type Invitation, type Membership } from '@mdt/api';
import { Badge, Banner, Button, Card, Dialog, EmptyState, Field, formatDate, IconButton, Input, ListSkeleton, Select, SkeletonBlock, UsageMeter, usageTone } from '@mdt/ui';
import { Mail, ShieldCheck, UserMinus, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { useAction, useInvalidate, useSetCached, useTimeZone, useUsage } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Confirm, Panel, TextLink, UpgradeLink, useConfirm, useNow } from '../../components/kit';
import { ErrorState, PageHeader, QueryState, useTitle } from '../../components/states';
import { humanise, plural } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { roleLabels } from '../../permissions/permissions';
import { useSession } from '../../session/session-provider';
import { timeAgo } from '../../shell/notifications';
import { assignableRoles, invitationStatus, invitationStatuses, isActiveMember, memberName, roleDescriptions, roleOptions, type AssignableRole } from './team-shared';

const listSkeleton = (
  <SkeletonBlock label="Loading">
    <ListSkeleton rows={3} />
  </SkeletonBlock>
);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

const inviteSchema = z.object({ email: rules.email, role: z.enum(assignableRoles) });
type InviteValues = z.infer<typeof inviteSchema>;

function InviteForm({ taken, onDone }: { taken: Set<string>; onDone: () => void }) {
  const form = useForm<InviteValues>({ resolver: zodResolver(inviteSchema), defaultValues: { email: '', role: 'viewer' } });
  const role = useWatch({ control: form.control, name: 'role' });
  const invite = useAction('invite', {
    invalidates: ['invitations', 'audit'],
    inline: true,
    success: (_, args) => `Invitation sent to ${args.body?.email ?? 'your teammate'}`,
    onSuccess: onDone,
  });
  const submit = form.handleSubmit(async (v) => {
    if (taken.has(v.email.toLowerCase())) return form.setError('email', { message: 'This person is already a member or has a pending invitation' });
    await invite.run({ body: { email: v.email, role: v.role } });
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {invite.message && <Banner tone="error">{invite.message}</Banner>}
      <Field label="Email address" required error={form.formState.errors.email?.message}>
        <Input type="email" autoComplete="off" maxLength={320} disabled={invite.pending} {...form.register('email')} />
      </Field>
      <Field label="Role" hint={roleDescriptions[role]} error={form.formState.errors.role?.message}>
        <Controller control={form.control} name="role" render={({ field }) => <Select value={field.value} onValueChange={field.onChange} options={roleOptions} disabled={invite.pending} />} />
      </Field>
      <p className="text-label text-fg-muted">Invitations last 7 days and use a seat while they are pending. The person invited sets up a new account from the link, so use an email address that does not already have a MyDigitalToma account.</p>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={invite.pending} onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" icon={UserPlus} loading={invite.pending} loadingLabel="Sending">
          Send invitation
        </Button>
      </div>
    </form>
  );
}

export default function TeamPage() {
  useTitle('Team');
  const can = useCan();
  const { user, workspace, refreshWorkspaces } = useSession();
  const timeZone = useTimeZone();
  const now = useNow();
  const usage = useUsage();
  const refresh = useInvalidate();
  const setCached = useSetCached();
  const readInvites = can('invitations.read');
  const canInvite = can('members.invite');
  const canUpdate = can('members.update');
  const canRemove = can('members.remove');
  const canRevoke = can('invitations.revoke');
  const members = useEndpoint('memberships');
  const invitations = useEndpoint('invitations', {}, { enabled: readInvites });
  const [inviting, setInviting] = useState(false);

  const isSelf = (m: Membership) => m.user_id === user?.id;
  const roleChange = useConfirm<{ member: Membership; role: AssignableRole }>();
  const removal = useConfirm<Membership>();
  const revocation = useConfirm<Invitation>();

  const update = useAction('updateMembership', {
    invalidates: ['memberships', 'audit'],
    inline: true,
    success: (_, args) => `Role changed to ${roleLabels[args.body?.role ?? 'viewer']}`,
    onSuccess: (_, args) => {
      const role = args.body?.role;
      if (role) setCached('memberships', (list) => list.map((m) => (m.id === args.id ? { ...m, role } : m)));
    },
  });
  const remove = useAction('removeMembership', { inline: true, success: 'Member removed' });
  const revoke = useAction('revokeInvitation', { invalidates: ['invitations', 'audit'], inline: true, success: 'Invitation revoked' });

  const active = members.data?.filter(isActiveMember) ?? [];
  const pendingInvites = invitations.data?.filter((i) => invitationStatus(i, now) === 'pending') ?? [];
  const seats = active.length + (readInvites ? pendingInvites.length : 0);
  const limit = usage.data?.limits.seats;
  const seatsLoading = usage.isPending || members.isPending || (readInvites && invitations.isPending);
  const seatsError = (!!usage.error && !usage.data) || (!!members.error && !members.data) || (readInvites && !!invitations.error && !invitations.data);
  const full = limit !== undefined && !seatsLoading && !seatsError && seats >= limit;
  const taken = new Set([...active.map((m) => m.email.toLowerCase()), ...pendingInvites.map((i) => i.email.toLowerCase())]);

  const changeRole = async ({ member, role }: { member: Membership; role: AssignableRole }) => {
    const result = await update.run({ id: member.id, body: { role } });
    if (result && isSelf(member)) await refreshWorkspaces().catch(() => undefined);
    return result;
  };

  const removeMember = async (member: Membership) => {
    const result = await remove.run({ id: member.id });
    if (!result) return result;
    if (isSelf(member)) {
      await refreshWorkspaces().catch(() => undefined);
    } else {
      setCached('memberships', (list) => list.filter((m) => m.id !== member.id));
      void refresh('memberships', 'audit');
    }
    return result;
  };

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Team"
        description={`The people who can see and work in ${workspace?.name ?? 'this workspace'}.`}
        actions={
          canInvite && (
            <Button icon={UserPlus} disabled={full || seatsLoading} onClick={() => setInviting(true)}>
              Invite someone
            </Button>
          )
        }
      />
      <div className="flex flex-col gap-6">
        <Panel title="Seats" icon={Users}>
          <div className="flex flex-col gap-3">
            <UsageMeter
              label="Seats used"
              used={seats}
              limit={limit ?? 0}
              loading={seatsLoading && !seatsError}
              error={seatsError ? 'Seat usage did not load' : undefined}
              action={limit !== undefined && usageTone(seats, limit) !== 'ok' ? <TextLink to="/billing/addons">Get more seats</TextLink> : undefined}
            />
            {!!usage.error && !usage.data && <ErrorState compact error={usage.error} onRetry={() => void usage.refetch()} retrying={usage.isFetching} />}
            <p className="text-label text-fg-muted">
              {readInvites
                ? `Counts ${plural(active.length, 'active member')} and ${plural(pendingInvites.length, 'pending invitation')}.`
                : 'Counts active members only. Your role cannot see pending invitations, which also use seats.'}
            </p>
            {full && canInvite && (
              <Banner tone="warning" title="All seats are in use" action={<UpgradeLink to="/billing/addons" variant="secondary">Add seats</UpgradeLink>}>
                Add seats, revoke a pending invitation or remove a member to invite someone new.
              </Banner>
            )}
          </div>
        </Panel>

        <Panel title="Members" icon={Users} description={members.data ? plural(members.data.length, 'member') : undefined}>
          <QueryState query={members} skeleton={listSkeleton} compact>
            {(list) =>
              list.length === 0 ? (
                <EmptyState compact icon={Users} title="No members found" description="Refresh to load the team again." onRetry={() => void members.refetch()} retrying={members.isFetching} />
              ) : (
                <ul className="divide-y">
                  {list.map((m) => {
                    const name = memberName(m);
                    const owner = m.role === 'owner';
                    const self = isSelf(m);
                    return (
                      <li key={m.id} className="py-row flex flex-wrap items-center gap-x-4 gap-y-3">
                        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-tint text-label font-semibold text-accent-text">
                          {initials(name)}
                        </span>
                        <div className="min-w-0 flex-1 basis-48">
                          <p className="flex flex-wrap items-center gap-2 font-medium text-fg">
                            <span className="break-words">{name}</span>
                            {self && <Badge tone="info">You</Badge>}
                            {!isActiveMember(m) && <Badge>{humanise(m.status)}</Badge>}
                          </p>
                          <p className="text-label break-all text-fg-muted">
                            {m.email} · Joined {formatDate(m.created_at, timeZone)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {canUpdate && !owner ? (
                            <Select<AssignableRole>
                              label={`Role for ${name}`}
                              className="w-36"
                              value={m.role as AssignableRole}
                              options={roleOptions}
                              disabled={update.pending}
                              onValueChange={(role) => {
                                if (role === m.role) return;
                                update.reset();
                                roleChange.ask({ member: m, role });
                              }}
                            />
                          ) : (
                            <Badge tone={owner ? 'info' : 'pending'}>{roleLabels[m.role]}</Badge>
                          )}
                          {canRemove && !owner && (
                            <IconButton
                              icon={UserMinus}
                              label={self ? 'Remove yourself from this workspace' : `Remove ${name}`}
                              onClick={() => {
                                remove.reset();
                                removal.ask(m);
                              }}
                            />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            }
          </QueryState>
          {!canUpdate && !canRemove && <p className="mt-4 text-label text-fg-muted">Only workspace owners and admins can change roles or remove members.</p>}
        </Panel>

        {readInvites && (
          <Panel title="Invitations" icon={Mail} description="Invitations expire after 7 days.">
            <QueryState query={invitations} skeleton={listSkeleton} compact>
              {(list) =>
                list.length === 0 ? (
                  <EmptyState
                    compact
                    icon={Mail}
                    title="No invitations yet"
                    description={canInvite ? 'Invite a colleague to work with you here.' : 'An owner or admin can invite new members.'}
                    action={
                      canInvite && !full ? (
                        <Button variant="secondary" icon={UserPlus} onClick={() => setInviting(true)}>
                          Invite someone
                        </Button>
                      ) : (
                        <Button asChild variant="secondary">
                          <Link to="/billing">{canInvite ? 'View billing' : 'See your plan'}</Link>
                        </Button>
                      )
                    }
                  />
                ) : (
                  <ul className="divide-y">
                    {list.map((i) => {
                      const status = invitationStatus(i, now);
                      const meta = invitationStatuses[status];
                      const when =
                        status === 'accepted'
                          ? `Accepted ${formatDate(i.accepted_at!, timeZone)}`
                          : status === 'revoked'
                            ? `Revoked ${formatDate(i.revoked_at!, timeZone)}`
                            : status === 'expired'
                              ? `Expired ${formatDate(i.expires_at, timeZone)}`
                              : `Expires ${timeAgo(i.expires_at, now)}`;
                      return (
                        <li key={i.id} className="py-row flex flex-wrap items-center gap-x-4 gap-y-2">
                          <div className="min-w-0 flex-1 basis-48">
                            <p className="font-medium break-all text-fg">{i.email}</p>
                            <p className="text-label text-fg-muted">
                              {roleLabels[i.role]} · Sent {formatDate(i.created_at, timeZone)} · {when}
                            </p>
                          </div>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          {canRevoke && status === 'pending' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Revoke invitation for ${i.email}`}
                              onClick={() => {
                                revoke.reset();
                                revocation.ask(i);
                              }}
                            >
                              Revoke
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )
              }
            </QueryState>
          </Panel>
        )}

        <Panel title="What each role can do" icon={ShieldCheck}>
          <dl className="grid gap-3 sm:grid-cols-2">
            {roles.map((r) => (
              <div key={r} className="rounded-md bg-subtle p-4">
                <dt className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                  {roleLabels[r]}
                  {workspace?.role === r && <Badge tone="info">Your role</Badge>}
                </dt>
                <dd className="mt-1 text-label text-fg-soft">{roleDescriptions[r]}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        {!readInvites && (
          <Card className="text-label text-fg-soft">
            Invitations are visible to analysts, admins and owners. Ask an owner or admin if someone needs to be added.
          </Card>
        )}
      </div>

      {canInvite && (
        <Dialog open={inviting} onOpenChange={setInviting} title="Invite a teammate" description="They will get an email with a link to join this workspace.">
          {inviting && <InviteForm taken={taken} onDone={() => setInviting(false)} />}
        </Dialog>
      )}

      <Confirm
        state={roleChange}
        confirmLabel="Change role"
        destructive={!!roleChange.target && isSelf(roleChange.target.member)}
        title={({ member, role }) => (isSelf(member) ? `Change your own role to ${roleLabels[role]}?` : `Make ${memberName(member)} ${role === 'viewer' ? 'a' : 'an'} ${roleLabels[role].toLowerCase()}?`)}
        description={({ member, role }) =>
          isSelf(member)
            ? `You will lose admin access straight away and will not be able to change it back yourself. ${roleDescriptions[role]}`
            : roleDescriptions[role]
        }
        onConfirm={changeRole}
        pending={update.pending}
        error={update.message}
      />
      <Confirm
        state={removal}
        confirmLabel={removal.target && isSelf(removal.target) ? 'Leave workspace' : 'Remove'}
        title={(m) => (isSelf(m) ? 'Remove yourself from this workspace?' : `Remove ${memberName(m)}?`)}
        description={(m) =>
          isSelf(m) ? 'You will lose access to this workspace immediately and cannot undo this yourself.' : 'They will lose access to this workspace immediately, and their seat will be freed.'
        }
        onConfirm={removeMember}
        pending={remove.pending}
        error={remove.message}
      />
      <Confirm
        state={revocation}
        confirmLabel="Revoke"
        title={(i) => `Revoke the invitation for ${i.email}?`}
        description={() => 'The invitation link will stop working and the seat will be freed.'}
        onConfirm={(i) => revoke.run({ id: i.id })}
        pending={revoke.pending}
        error={revoke.message}
      />
    </>
  );
}
