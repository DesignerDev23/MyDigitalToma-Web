import { REFERENCE_PATTERN } from '@mdt/api';
import { Button, useToast } from '@mdt/ui';
import { Download, Mail, RefreshCw } from 'lucide-react';
import { useAction } from '../../api/actions';
import { useDownload } from '../../api/files';
import { useCan } from '../../permissions/gate';
import { billingReads } from './checkout';

export const canCheckPayment = (status: string, provider: string | null, reference: string | null) => status === 'open' && provider === 'paystack' && !!reference && REFERENCE_PATTERN.test(reference);

export function useInvoiceActions() {
  const toast = useToast();
  const files = useDownload();
  const check = useAction('verifyPayment', {
    invalidates: billingReads,
    failure: 'Could not check this payment',
    onSuccess: (r) => {
      if (r.activated) toast.success('Payment confirmed');
      else if (['ongoing', 'pending', 'processing', 'queued'].includes(r.status)) toast.info('Payment is still processing', 'Check again in a moment.');
      else toast.info('No payment found yet', 'This invoice has not been paid.');
    },
  });
  const email = useAction('emailInvoice', { success: 'Copy sent to owners, admins and the billing email', failure: 'Could not email this invoice' });
  return {
    download: (id: string) => void files.download(id, (f) => f.invoice(id)),
    downloading: files.pending,
    check: (reference: string) => void check.run({ id: reference }),
    checking: check.pending ? check.variables?.id : undefined,
    email: (id: string) => void email.run({ id }),
    emailing: email.pending,
  };
}

export function InvoiceButtons({ id, status, checkReference }: { id: string; status: string; checkReference: string | null }) {
  const manager = useCan()('billing.manage');
  const a = useInvoiceActions();
  return (
    <>
      {manager && checkReference && (
        <Button variant="secondary" icon={RefreshCw} loading={!!a.checking} onClick={() => a.check(checkReference)}>
          Check payment
        </Button>
      )}
      {manager && status !== 'void' && (
        <Button variant="secondary" icon={Mail} loading={a.emailing} onClick={() => a.email(id)}>
          Email a copy
        </Button>
      )}
      <Button icon={Download} loading={a.downloading === id} onClick={() => a.download(id)}>
        Download PDF
      </Button>
    </>
  );
}
