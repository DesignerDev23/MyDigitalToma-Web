import type { Invoice } from '@mdt/api';
import { Button, Card, DataTable, formatDate, formatNaira, IconButton, SegmentedControl, StateView, type Column } from '@mdt/ui';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { ListLoading, UpgradeLink } from '../../components/kit';
import { QueryState } from '../../components/states';
import { useCan } from '../../permissions/gate';
import { BillingLayout, InvoiceBadge, invoiceKinds, invoiceTitle } from './billing-layout';
import { canCheckPayment, useInvoiceActions } from './invoice-actions';

export default function InvoicesPage() {
  const invoices = useEndpoint('invoices');
  const zone = useTimeZone();
  const manager = useCan()('billing.manage');
  const actions = useInvoiceActions();
  const [view, setView] = useState<'paid' | 'other'>('paid');

  const columns: Column<Invoice>[] = [
    {
      id: 'invoice',
      header: 'Invoice',
      cell: (i) => (
        <Link to={`/billing/invoices/${i.id}`} className="group block min-w-0 rounded-sm">
          <span className="block font-medium text-fg group-hover:text-accent-text">{invoiceTitle(i)}</span>
          <span className="text-label text-fg-muted">{i.number ?? invoiceKinds[i.kind]}</span>
        </Link>
      ),
    },
    { id: 'date', header: 'Date', hideBelow: 'md', cell: (i) => formatDate(i.paid_at ?? i.created_at, zone) },
    { id: 'status', header: 'Status', hideBelow: 'md', cell: (i) => <InvoiceBadge status={i.status} /> },
    { id: 'amount', header: 'Amount', align: 'right', cell: (i) => <span className="font-medium tabular">{formatNaira(i.amount_kobo)}</span> },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (i) => (
        <div className="flex items-center justify-end gap-1">
          {manager && canCheckPayment(i.status, i.provider, i.provider_invoice_id) && (
            <Button size="sm" variant="secondary" loading={actions.checking === i.provider_invoice_id} disabled={!!actions.checking} onClick={() => actions.check(i.provider_invoice_id!)}>
              Check payment
            </Button>
          )}
          <IconButton icon={Download} label={`Download ${i.number ?? invoiceTitle(i)}`} loading={actions.downloading === i.id} onClick={() => actions.download(i.id)} />
        </div>
      ),
    },
  ];

  return (
    <BillingLayout title="Invoices" description="Receipts for every payment this workspace has made.">
      <QueryState query={invoices} skeleton={<ListLoading label="Loading invoices" />}>
        {(list) => {
          const paid = list.filter((i) => i.status === 'paid');
          const other = list.filter((i) => i.status !== 'paid');
          const rows = view === 'paid' ? paid : other;
          return (
            <>
              <div>
                <SegmentedControl
                  label="Invoice status"
                  value={view}
                  onValueChange={setView}
                  options={[
                    { value: 'paid', label: `Paid (${paid.length})` },
                    { value: 'other', label: `Unpaid and void (${other.length})` },
                  ]}
                />
              </div>
              {rows.length ? (
                <DataTable caption={view === 'paid' ? 'Paid invoices' : 'Unpaid and void invoices'} columns={columns} rows={rows} rowKey={(i) => i.id} refreshing={invoices.isFetching} />
              ) : (
                <Card>
                  {view === 'paid' ? (
                    <StateView kind="empty" title="No payments yet" description="Your receipts will appear here after your first payment." action={<UpgradeLink />} />
                  ) : (
                    <StateView kind="empty" compact title="Nothing outstanding" description="Unfinished or cancelled checkouts would appear here." action={<Button variant="secondary" onClick={() => setView('paid')}>Show paid invoices</Button>} />
                  )}
                </Card>
              )}
            </>
          );
        }}
      </QueryState>
    </BillingLayout>
  );
}
