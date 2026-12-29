import { Button, useToast } from '@mdt/ui';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useApi } from '../../api/context';
import type { Row } from '../../api/hooks';
import { AdminTable, scoped, type Cols } from '../../components/admin-table';
import { useDialog } from '../../components/form';
import { Cell, DetailDrawer, Facts, IdText, JsonView, OpenButton, OrgLink, saveBlob, Status } from '../../components/kit';
import { Page } from '../../components/states';
import { errorMessage } from '../../lib/errors';
import { date, label, naira, options, shortId, when } from '../../lib/format';
import { useCan } from '../../permissions/gate';

type Invoice = Row<'invoices'>;
const invoiceName = (i: Invoice) => i.number ?? `Invoice ${shortId(i.id)}`;

export function invoiceTargets(i: Pick<Invoice, 'provider' | 'status'>) {
  if (i.provider === 'paystack') return i.status === 'open' ? (['void'] as const) : [];
  return (['open', 'paid', 'void'] as const).filter((s) => s !== i.status);
}

function PdfButton({ invoice, compact }: { invoice: Invoice; compact?: boolean }) {
  const api = useApi();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const file = await api.invoicePdf(invoice.id);
      saveBlob(file.blob, file.filename);
    } catch (err) {
      toast.error('Could not download the invoice', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button size={compact ? 'sm' : 'md'} variant={compact ? 'ghost' : 'secondary'} icon={Download} loading={busy} aria-label={compact ? `Download ${invoiceName(invoice)}` : undefined} onClick={() => void download()}>
      {compact ? 'PDF' : 'Download PDF'}
    </Button>
  );
}

export function InvoicesTable({ organizationId }: { organizationId?: string }) {
  const access = useCan();
  const dialog = useDialog();
  const [open, setOpen] = useState<Invoice | null>(null);
  const columns: Cols<'invoices'> = [
    { id: 'number', header: 'Invoice', cell: (i) => <Cell main={<OpenButton onClick={() => setOpen(i)}>{invoiceName(i)}</OpenButton>} sub={label(i.kind)} /> },
    ...(organizationId ? [] : [{ id: 'org', header: 'Workspace', cell: (i: Invoice) => <OrgLink id={i.organization_id} name={i.organization_name} /> }]),
    { id: 'amount', header: 'Amount', align: 'right', cell: (i) => naira(i.amount_kobo) },
    { id: 'status', header: 'Status', cell: (i) => <Status value={i.status} /> },
    { id: 'provider', header: 'Provider', hideBelow: 'lg', cell: (i) => label(i.provider) },
    { id: 'created', header: 'Created', hideBelow: 'md', cell: (i) => date(i.created_at) },
    { id: 'pdf', header: 'PDF', align: 'right', hideBelow: 'md', cell: (i) => <PdfButton invoice={i} compact /> },
  ];
  const targets = open ? invoiceTargets(open) : [];
  return (
    <>
      <AdminTable endpoint="invoices" caption="Invoices" statuses={options(['draft', 'open', 'paid', 'void'])} columns={columns} onRowClick={setOpen} empty="No invoices" {...scoped(organizationId, 'inv')} />
      {open && (
        <DetailDrawer
          open
          onClose={() => setOpen(null)}
          title={invoiceName(open)}
          description={open.description ?? label(open.kind)}
          footer={
            <>
              <PdfButton invoice={open} />
              {access.call('updateInvoice') && targets.length > 0 && (
                <Button
                  onClick={() =>
                    dialog.open({
                      endpoint: 'updateInvoice',
                      id: open.id,
                      title: 'Change invoice status',
                      description: open.provider === 'paystack' ? 'Paystack invoices can only be voided while open.' : undefined,
                      fields: [{ name: 'status', label: 'New status', kind: 'select', options: options(targets), initial: targets[0], wide: true }],
                      submit: 'Update invoice',
                      emails: true,
                      success: 'Invoice updated',
                      invalidates: ['invoices', 'billingOverview', 'commerceOverview'],
                      onDone: () => setOpen(null),
                    })
                  }
                >
                  Change status
                </Button>
              )}
            </>
          }
        >
          <Facts
            items={[
              ['Workspace', <OrgLink key="o" id={open.organization_id} name={open.organization_name} />],
              ['Status', <Status key="s" value={open.status} />],
              ['Amount', naira(open.amount_kobo)],
              ['Discount', naira(open.discount_kobo)],
              ['Tax', naira(open.tax_kobo)],
              ['Coupon', open.coupon_code],
              ['Kind', label(open.kind)],
              ['Provider', label(open.provider)],
              ['Provider invoice', open.provider_invoice_id],
              ['Period', `${date(open.period_start)} – ${date(open.period_end)}`],
              ['Paid', when(open.paid_at)],
              ['Created', when(open.created_at)],
            ]}
          />
          <IdText id={open.id} />
        </DetailDrawer>
      )}
      {dialog.element}
    </>
  );
}

export function InvoicesPage() {
  return (
    <Page title="Invoices" description="Subscription, add-on and manual invoices.">
      <InvoicesTable />
    </Page>
  );
}

export function WebhooksPage() {
  const [open, setOpen] = useState<Row<'webhooks'> | null>(null);
  const eventOf = (w: Row<'webhooks'>) => {
    const payload = w.payload as { event?: unknown } | null;
    return typeof payload?.event === 'string' ? payload.event : undefined;
  };
  return (
    <Page title="Webhooks" description="Events received from the payment provider.">
      <AdminTable
        endpoint="webhooks"
        caption="Webhooks"
        search="Search event ID"
        onRowClick={setOpen}
        empty="No webhooks received"
        columns={[
          { id: 'event', header: 'Event', cell: (w) => <Cell main={<OpenButton onClick={() => setOpen(w)}>{w.event_id ?? shortId(w.id)}</OpenButton>} sub={eventOf(w)} /> },
          { id: 'provider', header: 'Provider', hideBelow: 'md', cell: (w) => label(w.provider) },
          { id: 'processed', header: 'Processed', cell: (w) => <Status value={w.processed_at ? 'completed' : 'pending'} text={w.processed_at ? 'Processed' : 'Pending'} /> },
          { id: 'created', header: 'Received', hideBelow: 'md', cell: (w) => when(w.created_at) },
        ]}
      />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={eventOf(open) ?? 'Webhook event'} description={open.event_id ?? undefined} wide>
          <Facts items={[['Provider', label(open.provider)], ['Received', when(open.created_at)], ['Processed', when(open.processed_at)]]} />
          <JsonView value={open.payload} summary="Payload" />
        </DetailDrawer>
      )}
    </Page>
  );
}
