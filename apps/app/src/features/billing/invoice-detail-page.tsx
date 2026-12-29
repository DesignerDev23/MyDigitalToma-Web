import type { InvoiceDetail } from '@mdt/api';
import { Card, formatDate, formatNaira, Logo, Skeleton, SkeletonBlock } from '@mdt/ui';
import { useParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { BackLink, Fact } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { normaliseBrand } from '../../lib/errors';
import { InvoiceBadge, invoiceKinds } from './billing-layout';
import { canCheckPayment, InvoiceButtons } from './invoice-actions';

function Party({ title, name, lines }: { title: string; name: string | null; lines: Array<string | null | false> }) {
  return (
    <div className="min-w-0">
      <h2 className="eyebrow mb-2">{title}</h2>
      <p className="font-semibold text-fg">{name ? normaliseBrand(name) : 'Not provided'}</p>
      {lines.filter(Boolean).map((l) => (
        <p key={String(l)} className="text-label break-words whitespace-pre-line text-fg-soft">
          {l}
        </p>
      ))}
    </div>
  );
}

function Receipt({ invoice }: { invoice: InvoiceDetail }) {
  const zone = useTimeZone();
  const { seller, buyer } = invoice;
  const rate = invoice.taxRateBps / 100;
  return (
    <Card as="article" className="mx-auto flex w-full max-w-3xl flex-col gap-8 sm:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Logo className="h-8 w-auto" />
        <div className="text-right">
          <InvoiceBadge status={invoice.status} />
          <p className="mt-2 text-label text-fg-muted">Issued {formatDate(invoice.issuedAt, zone)}</p>
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <Party title="From" name={seller.name ?? 'MyDigitalToma'} lines={[seller.address, seller.email, seller.phone, seller.registration && `Registration ${seller.registration}`, seller.taxId && `Tax ID ${seller.taxId}`]} />
        <Party title="Billed to" name={buyer.name} lines={[buyer.address, buyer.email, buyer.taxId && `Tax ID ${buyer.taxId}`]} />
      </div>
      <div>
        <table className="w-full text-left">
          <caption className="sr-only">Items</caption>
          <thead>
            <tr className="border-b text-label text-fg-muted">
              <th scope="col" className="pb-2 font-medium">
                Description
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((l, i) => (
              <tr key={i} className="border-b">
                <td className="py-3 pr-4">{normaliseBrand(l.description)}</td>
                <td className="py-3 text-right tabular">{formatNaira(l.amountKobo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-4 ml-auto flex max-w-xs flex-col gap-2">
          <div className="flex justify-between gap-4 text-fg-soft">
            <dt>Subtotal</dt>
            <dd className="tabular">{formatNaira(invoice.subtotalKobo)}</dd>
          </div>
          {invoice.discountKobo > 0 && (
            <div className="flex justify-between gap-4 text-fg-soft">
              <dt>Discount{invoice.couponCode ? ` (${invoice.couponCode})` : ''}</dt>
              <dd className="tabular">−{formatNaira(invoice.discountKobo)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 border-t pt-3 text-card-title font-semibold">
            <dt>Total</dt>
            <dd className="tabular">{formatNaira(invoice.totalKobo)}</dd>
          </div>
          {invoice.taxKobo > 0 && (
            <div className="flex justify-between gap-4 text-label text-fg-muted">
              <dt>Includes VAT{rate ? ` at ${rate}%` : ''}</dt>
              <dd className="tabular">{formatNaira(invoice.taxKobo)}</dd>
            </div>
          )}
        </dl>
      </div>
      <dl className="grid gap-4 border-t pt-6 sm:grid-cols-2">
        <Fact label="Type">{invoiceKinds[invoice.kind]}</Fact>
        {invoice.periodStart && invoice.periodEnd && (
          <Fact label="Period">
            {formatDate(invoice.periodStart, zone)} to {formatDate(invoice.periodEnd, zone)}
          </Fact>
        )}
        {invoice.paymentMethod && <Fact label="Payment method">{invoice.paymentMethod}</Fact>}
        {invoice.paymentReference && <Fact label="Reference">{invoice.paymentReference}</Fact>}
      </dl>
    </Card>
  );
}

export default function InvoiceDetailPage() {
  const { id = '' } = useParams();
  const invoice = useEndpoint('invoice', { id });
  const open = invoice.data?.status === 'open';
  const list = useEndpoint('invoices', {}, { enabled: open });
  const row = list.data?.find((i) => i.id === id);
  const data = invoice.data;
  const title = data ? `${data.status === 'paid' ? 'Receipt' : 'Invoice'}${data.number ? ` ${data.number}` : ''}` : 'Invoice';
  useTitle(title);
  return (
    <>
      <BackLink to="/billing/invoices">All invoices</BackLink>
      <PageHeader title={title} actions={data && <InvoiceButtons id={data.id} status={data.status} checkReference={row && canCheckPayment(row.status, row.provider, row.provider_invoice_id) ? row.provider_invoice_id : null} />} />
      <QueryState query={invoice} skeleton={<SkeletonBlock label="Loading invoice"><Skeleton className="mx-auto h-[32rem] max-w-3xl rounded-lg" /></SkeletonBlock>}>
        {(d) => <Receipt invoice={d} />}
      </QueryState>
    </>
  );
}
