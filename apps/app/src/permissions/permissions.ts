import type { Role, Subscription } from '@mdt/api';

const viewer = [
  'org.read',
  'members.read',
  'billing.read',
  'usage.read',
  'keywords.read',
  'sources.read',
  'collection.read',
  'mentions.read',
  'dashboard.read',
  'analysis.read',
  'briefings.read',
  'smart_search.read',
  'alerts.read',
  'insights.read',
  'reports.read',
  'exports.read',
] as const;

const analyst = [
  ...viewer,
  'invitations.read',
  'keywords.write',
  'collection.run',
  'mentions.write',
  'mentions.correct',
  'analysis.run',
  'briefings.write',
  'smart_search.run',
  'alerts.write',
  'reports.write',
  'exports.write',
] as const;

const admin = [...analyst, 'org.update', 'members.invite', 'members.update', 'members.remove', 'invitations.revoke', 'audit.read', 'billing.manage', 'sources.update'] as const;

export type Permission = (typeof admin)[number];

const matrix: Record<Role, ReadonlySet<Permission>> = {
  owner: new Set(admin),
  admin: new Set(admin),
  analyst: new Set(analyst),
  viewer: new Set(viewer),
};

export const allPermissions: readonly Permission[] = admin;

export function hasPermission(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && (matrix[role]?.has(permission) ?? false);
}

export const roleLabels: Record<Role, string> = { owner: 'Owner', admin: 'Admin', analyst: 'Analyst', viewer: 'Viewer' };

export const isPaused = (subscription: Pick<Subscription, 'status'> | undefined) => subscription?.status === 'expired' || subscription?.status === 'canceled';
