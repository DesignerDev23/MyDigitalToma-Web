import type { ApiError } from '@mdt/api';
import { Button, Dialog } from '@mdt/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useApi } from '../api/context';
import { errorMessage } from '../lib/errors';
import { useCan } from '../permissions/gate';
import { useSession } from '../session/session-provider';

/** Handles failures that concern the whole app rather than one screen. */
export function GlobalErrors() {
  const api = useApi();
  const { selectWorkspace, refreshWorkspaces } = useSession();
  const navigate = useNavigate();
  const can = useCan();
  const [upgrade, setUpgrade] = useState<ApiError | null>(null);

  useEffect(
    () =>
      api.client.onError((error) => {
        if (error.status === 402) setUpgrade(error);
        if (error.message === 'Organization is suspended' || error.message === 'Organization not found') {
          if (!api.client.currentOrganization) return;
          selectWorkspace(null, error.status === 403 ? 'suspended' : 'missing');
          void refreshWorkspaces().catch(() => undefined);
          void navigate('/workspaces', { replace: true });
        }
      }),
    [api, navigate, selectWorkspace, refreshWorkspaces],
  );

  const go = (to: string) => {
    setUpgrade(null);
    void navigate(to);
  };
  const payment = upgrade?.code === 'PAYMENT_REQUIRED';
  const manager = can('billing.manage');

  return (
    <Dialog
      size="sm"
      open={!!upgrade}
      onOpenChange={(open) => !open && setUpgrade(null)}
      title={payment ? 'A plan is needed' : 'You have reached a limit'}
      footer={
        <>
          {!payment && (
            <Button variant="secondary" onClick={() => go('/billing/addons')}>
              Add-on packs
            </Button>
          )}
          <Button onClick={() => go('/billing')}>{manager ? (payment ? 'Choose or renew a plan' : 'See plans') : 'View billing'}</Button>
        </>
      }
    >
      <p>{upgrade && errorMessage(upgrade)}</p>
      <p className="mt-2 text-fg-soft">
        {manager ? (payment ? 'Choose a plan or renew yours to continue.' : 'Upgrade your plan or buy an add-on pack for more room this month.') : 'Ask a workspace owner or admin to change the plan.'}
      </p>
    </Dialog>
  );
}
