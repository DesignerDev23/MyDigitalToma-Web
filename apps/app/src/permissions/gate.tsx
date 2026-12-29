import { Button, StateView } from '@mdt/ui';
import { useCallback, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useEndpoint } from '../api/hooks';
import { useSession } from '../session/session-provider';
import { hasPermission, isPaused, type Permission } from './permissions';

export function useCan() {
  const role = useSession().workspace?.role;
  return useCallback((permission: Permission) => hasPermission(role, permission), [role]);
}

/** Renders children only when the active role has the permission. */
export function Can({ permission, fallback = null, children }: { permission: Permission; fallback?: ReactNode; children: ReactNode }) {
  return useCan()(permission) ? <>{children}</> : <>{fallback}</>;
}

export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const can = useCan();
  if (can(permission)) return <>{children}</>;
  return (
    <StateView
      kind="forbidden"
      action={
        <Button asChild variant="secondary">
          <Link to="/">Back to dashboard</Link>
        </Button>
      }
    />
  );
}

/** Whether collection, smart search, briefings, exports and competitor actions are paused. */
export function useMonitoringPaused() {
  const subscription = useEndpoint('subscription', {}, { staleTime: 60_000 });
  return isPaused(subscription.data);
}
