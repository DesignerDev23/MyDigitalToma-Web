import type { Invitation, Membership, Role } from '@mdt/api';
import type { Option, StatusTone } from '@mdt/ui';
import { roleLabels } from '../../permissions/permissions';

export const assignableRoles = ['admin', 'analyst', 'viewer'] as const;
export type AssignableRole = (typeof assignableRoles)[number];

export const roleOptions: Option<AssignableRole>[] = assignableRoles.map((value) => ({ value, label: roleLabels[value] }));

export const roleDescriptions: Record<Role, string> = {
  owner: 'Full control of the workspace, including billing and the team. The owner cannot be changed or removed.',
  admin: 'Everything an analyst can do, plus workspace settings, team management, sources, the audit log and billing.',
  analyst: 'Can manage keywords, competitors and alerts, correct mentions, run searches, and create briefings, reports and exports.',
  viewer: 'Can read mentions, insights, briefings, reports and exports, but cannot change anything.',
};

export type InvitationStatus = 'accepted' | 'revoked' | 'expired' | 'pending';

export function invitationStatus(i: Invitation, now = Date.now()): InvitationStatus {
  if (i.accepted_at) return 'accepted';
  if (i.revoked_at) return 'revoked';
  if (new Date(i.expires_at).getTime() <= now) return 'expired';
  return 'pending';
}

export const invitationStatuses: Record<InvitationStatus, { label: string; tone: StatusTone }> = {
  pending: { label: 'Pending', tone: 'info' },
  accepted: { label: 'Accepted', tone: 'positive' },
  expired: { label: 'Expired', tone: 'warning' },
  revoked: { label: 'Revoked', tone: 'pending' },
};

export const isActiveMember = (m: Membership) => m.status === 'active';
export const memberName = (m: Pick<Membership, 'full_name' | 'email'>) => m.full_name.trim() || m.email;
