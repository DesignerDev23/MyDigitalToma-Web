import { Button, Skeleton, SkeletonBlock } from '@mdt/ui';
import { LogOut } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useAction } from '../../api/actions';
import { Confirm, useConfirm } from '../../components/kit';
import { SectionNav } from '../../components/section-nav';
import { PageHeader, useTitle } from '../../components/states';
import { isCooldown } from '../../lib/errors';
import { useSession } from '../../session/session-provider';
import { accountItems } from '../../shell/navigation';
import { useCooldown } from '../auth/auth-layout';

export function AccountLayout({ title, description, actions, children }: { title: string; description: string; actions?: ReactNode; children: ReactNode }) {
  useTitle(title);
  return (
    <>
      <PageHeader eyebrow="Account" title={title} description={description} actions={actions} />
      <SectionNav id="account" label="Account" items={accountItems} />
      <div className="flex max-w-3xl flex-col gap-6">{children}</div>
    </>
  );
}

export function AccountSkeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <SkeletonBlock label={label} className="depth-card p-surface flex flex-col gap-4 rounded-lg">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="w-3/4" />
      <Skeleton className="w-1/2" />
    </SkeletonBlock>
  );
}

/** Seconds to wait after a rate-limited response. */
export function useRetryWait(error: unknown) {
  const { remaining, start } = useCooldown();
  useEffect(() => {
    if (isCooldown(error)) start(error.retryAfterMs ?? 60_000);
  }, [error, start]);
  return remaining;
}

export const waitLabel = (wait: number, label: string) => (wait > 0 ? `Try again in ${wait}s` : label);

export function SignOutEverywhere({ variant = 'secondary' }: { variant?: 'primary' | 'secondary' | 'danger' }) {
  const { logout } = useSession();
  const confirm = useConfirm<true>();
  const [leaving, setLeaving] = useState(false);
  const revoke = useAction('revokeAllSessions', { inline: true, success: 'Signed out of all devices' });
  return (
    <>
      <Button
        variant={variant}
        icon={LogOut}
        onClick={() => {
          revoke.reset();
          confirm.ask(true);
        }}
      >
        Sign out of all devices
      </Button>
      <Confirm
        state={confirm}
        confirmLabel="Sign out everywhere"
        title={() => 'Sign out of all devices?'}
        description={() => 'Every device signed in to your account, including this one, will be signed out.'}
        onConfirm={async () => {
          const result = await revoke.run();
          if (result) {
            setLeaving(true);
            await logout();
          }
          return result;
        }}
        pending={revoke.pending || leaving}
        error={revoke.message}
      />
    </>
  );
}
