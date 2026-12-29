import { platformEndpoints, type Permission, type PlatformEndpoint, type StaffRole } from '@mdt/api/platform';

const all: Permission[] = ['platform.orgs.read', 'platform.audit.read', 'platform.support.grant', 'platform.ai.read', 'platform.billing.read', 'platform.orgs.suspend', 'platform.staff.manage', 'platform.plans.manage', 'platform.control'];

export const rolePermissions: Record<StaffRole, readonly Permission[]> = {
  super_admin: all,
  support: ['platform.orgs.read', 'platform.audit.read', 'platform.support.grant', 'platform.ai.read'],
  finance: ['platform.orgs.read', 'platform.audit.read', 'platform.billing.read'],
};

export const roleLabels: Record<StaffRole, string> = { super_admin: 'Super admin', support: 'Support', finance: 'Finance' };

export const can = (role: StaffRole | undefined, permission: Permission | null) => !!role && (permission === null || rolePermissions[role].includes(permission));

/** Finance holds the read permission but cannot see collection runs. */
const hidden: Partial<Record<StaffRole, readonly PlatformEndpoint[]>> = { finance: ['runs', 'run'] };

export const canCall = (role: StaffRole | undefined, endpoint: PlatformEndpoint) => !!role && can(role, platformEndpoints[endpoint].permission) && !hidden[role]?.includes(endpoint);
