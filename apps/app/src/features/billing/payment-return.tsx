import { REFERENCE_PATTERN } from '@mdt/api';
import { Button, Card, Spinner, StateView } from '@mdt/ui';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useInvalidate } from '../../api/actions';
import { useApi } from '../../api/context';
import { ErrorState, PageHeader, useTitle } from '../../components/states';
import { useCan } from '../../permissions/gate';
import { useSession, useWorkspace } from '../../session/session-provider';
import { billingReads, clearCheckout, readCheckout, toPlanCode } from './checkout';

const waiting = new Set(['ongoing', 'pending', 'processing', 'queued']);
const toDashboard = (
  <Button asChild>
    <Link to="/">Go to dashboard</Link>
  </Button>
);
const toBilling = (
  <Button asChild variant="secondary">
    <Link to="/billing">View billing</Link>
  </Button>
);

export function PaymentSuccessPage() {
  useTitle('Payment status');
  const [params] = useSearchParams();
  const api = useApi();
  const { workspaces, selectWorkspace } = useSession();
  const workspace = useWorkspace();
  const can = useCan();
  const invalidate = useInvalidate();
  const [saved] = useState(readCheckout);
  const reference = params.get('reference') ?? params.get('trxref') ?? saved?.reference ?? '';
  const valid = REFERENCE_PATTERN.test(reference);
  const target = saved && saved.reference === reference ? saved.organizationId : workspace.id;
  const switching = target !== workspace.id && workspaces.some((w) => w.id === target && w.status === 'active');

  useEffect(() => {
    if (switching) selectWorkspace(target);
  }, [switching, target, selectWorkspace]);

  const verify = useQuery({
    queryKey: ['ws', workspace.id, 'verifyPayment', reference],
    enabled: valid && !switching && can('billing.manage'),
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      let result = await api.call('verifyPayment', { id: reference, organizationId: workspace.id });
      for (let i = 0; i < 4 && !result.activated && waiting.has(result.status); i++) {
        await new Promise((r) => setTimeout(r, 2500));
        result = await api.call('verifyPayment', { id: reference, organizationId: workspace.id });
      }
      return result;
    },
  });

  const activated = verify.data?.activated;
  const addon = reference.startsWith('mdt-addon-') || (saved?.reference === reference && !!saved.addon);
  useEffect(() => {
    if (!activated) return;
    clearCheckout();
    void invalidate(...billingReads);
  }, [activated, invalidate]);

  return (
    <>
      <PageHeader title="Payment status" />
      <Card>
        {!valid ? (
          <StateView kind="notFound" title="No payment to check" description="This link does not include a payment reference." action={toBilling} />
        ) : !can('billing.manage') ? (
          <StateView kind="forbidden" action={toDashboard} />
        ) : verify.error ? (
          <ErrorState error={verify.error} onRetry={() => void verify.refetch()} retrying={verify.isFetching} />
        ) : !verify.data || verify.isFetching ? (
          <div role="status" className="flex flex-col items-center gap-4 py-16">
            <Spinner size={28} className="text-accent-text" />
            <p className="text-fg-soft">Confirming your payment…</p>
          </div>
        ) : activated ? (
          <StateView
            kind="empty"
            icon={CircleCheck}
            title="Payment confirmed"
            description={addon ? 'Your add-on is active and the extra allowance is ready to use.' : 'Your plan is active and your receipt is ready in billing.'}
            action={
              <>
                {toDashboard}
                <Button asChild variant="secondary">
                  <Link to={addon ? '/billing/addons' : '/billing/invoices'}>{addon ? 'View add-ons' : 'View invoices'}</Link>
                </Button>
              </>
            }
          />
        ) : (
          <StateView
            kind={waiting.has(verify.data.status) ? 'paused' : 'error'}
            title={waiting.has(verify.data.status) ? 'Payment is still processing' : 'Payment was not completed'}
            description={waiting.has(verify.data.status) ? 'This can take a moment. Check again shortly.' : 'No payment was confirmed. You can try again from billing.'}
            onRetry={waiting.has(verify.data.status) ? () => void verify.refetch() : undefined}
            action={toBilling}
          />
        )}
      </Card>
    </>
  );
}

export function PaymentCancelPage() {
  useTitle('Payment cancelled');
  const [saved] = useState(readCheckout);
  const workspace = useWorkspace();
  const plan = saved?.organizationId === workspace.id && saved.planCode ? toPlanCode(saved.planCode) : undefined;
  const retry = saved?.organizationId === workspace.id && saved.addon ? '/billing/addons' : plan ? `/billing?plan=${plan}` : '/billing';
  return (
    <>
      <PageHeader title="Payment cancelled" />
      <Card>
        <StateView
          kind="empty"
          title="You left checkout"
          description="Nothing was charged and your current plan is unchanged."
          action={
            <>
              <Button asChild>
                <Link to={retry}>Try again</Link>
              </Button>
              {toBilling}
            </>
          }
        />
      </Card>
    </>
  );
}

export function StubCheckoutPage() {
  useTitle('Simulated checkout');
  const [params] = useSearchParams();
  const plan = toPlanCode(params.get('plan') ?? '');
  return (
    <>
      <PageHeader title="Simulated checkout" />
      <Card>
        <StateView
          kind="empty"
          title="Payments are simulated here"
          description={`This environment uses a test billing provider, so no real payment is taken${plan ? ` for the ${plan} plan` : ''}.`}
          action={
            <>
              <Button asChild>
                <Link to="/billing">Back to billing</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/">Go to dashboard</Link>
              </Button>
            </>
          }
        />
      </Card>
    </>
  );
}
