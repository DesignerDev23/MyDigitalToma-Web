import type { Permission, PlatformEndpoint } from '@mdt/api/platform';
import { Button, StateView } from '@mdt/ui';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useSession } from '../session/session-provider';
import { can, canCall } from './permissions';

export function useCan() {
  const role = useSession().staff?.role;
  return useMemo(() => ({ role, can: (p: Permission) => can(role, p), call: (e: PlatformEndpoint) => canCall(role, e), admin: role === 'super_admin' }), [role]);
}

export function Can({ permission, call, children }: { permission?: Permission; call?: PlatformEndpoint; children: ReactNode }) {
  const access = useCan();
  if (permission && !access.can(permission)) return null;
  if (call && !access.call(call)) return null;
  return <>{children}</>;
}

export function NoAccess({ description = 'Your staff role does not include this page. Ask a super admin if you need it.', action, compact }: { description?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <StateView
      kind="forbidden"
      title="You do not have access"
      description={description}
      compact={compact}
      action={
        action ??
        (compact ? undefined : (
          <Button asChild variant="secondary">
            <Link to="/">Go to dashboard</Link>
          </Button>
        ))
      }
    />
  );
}

export function RequireAccess({ call, children }: { call: PlatformEndpoint; children: ReactNode }) {
  return useCan().call(call) ? <>{children}</> : <NoAccess />;
}
