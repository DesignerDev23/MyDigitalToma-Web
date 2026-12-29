import { metrics, type Addon, type AddonPack, type Metric } from '@mdt/api';
import { Badge, Banner, Button, Card, Chip, Field, formatDate, formatNaira, IconTile, Select, StateView } from '@mdt/ui';
import { BookOpenText, Download, Hash, MessageSquareText, Package, Radar, Scale, Users, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAction, useSubscription, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { CardsLoading, Confirm, ListLoading, Panel, UpgradeLink, useConfirm } from '../../components/kit';
import { ErrorState, QueryState } from '../../components/states';
import { normaliseBrand } from '../../lib/errors';
import { plural } from '../../lib/labels';
import { BillingLayout, PaymentUnavailable, useBillingAccess } from './billing-layout';
import { billingReads, metricAmount, metricLabels, useCheckoutRedirect } from './checkout';
import { PurchaseDialog } from './purchase-dialog';

const icons: Record<Metric, LucideIcon> = {
  monthly_mentions: MessageSquareText,
  search_words: Hash,
  seats: Users,
  smart_searches: Radar,
  ai_briefings: BookOpenText,
  exports: Download,
  competitors: Scale,
};

const units = Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: plural(i + 1, 'pack') }));

function BuyAddon({ pack, trial, onClose }: { pack: AddonPack; trial: boolean; onClose: () => void }) {
  const [count, setCount] = useState(1);
  const redirect = useCheckoutRedirect({ onActivated: onClose });
  const buy = useAction('buyAddon', { invalidates: billingReads, inline: true, onSuccess: (r) => void redirect.follow(r) });
  const monthly = pack.billing_type === 'monthly';
  return (
    <PurchaseDialog
      open
      onClose={onClose}
      title={pack.name}
      description={monthly ? 'This add-on renews every month until you stop it.' : `This add-on lasts ${plural(pack.duration_days ?? 30, 'day')}.`}
      line={`${pack.name}${count > 1 ? ` × ${count}` : ''}`}
      subtotalKobo={pack.price_kobo * count}
      target={{ addonCode: pack.code, units: count }}
      recurring={monthly}
      paystack
      notice={trial ? <Banner tone="warning">This add-on may last longer than your trial. Choose a plan to keep using it after the trial ends.</Banner> : undefined}
      pending={buy.pending || redirect.leaving}
      error={redirect.problem ?? buy.message}
      onConfirm={(extras) => void buy.run({ body: { code: pack.code, units: count, ...extras } })}
    >
      <Field label="How many" hint={`Adds ${metricAmount(pack.metric, pack.quantity * count)}.`}>
        <Select value={String(count)} onValueChange={(v) => setCount(Number(v))} options={units} disabled={buy.pending || redirect.leaving} />
      </Field>
    </PurchaseDialog>
  );
}

function OwnedAddons({ onRebuy }: { onRebuy?: (code: string) => void }) {
  const addons = useEndpoint('addons');
  const zone = useTimeZone();
  const { manager } = useBillingAccess();
  const confirm = useConfirm<Addon>();
  const cancel = useAction('cancelAddon', { invalidates: ['addons'], inline: true, success: (r) => (r.endsAt ? `Renewal stopped. The allowance lasts until ${formatDate(r.endsAt, zone)}.` : 'Renewal stopped') });
  return (
    <Panel title="Your add-ons" icon={Package}>
      <QueryState query={addons} compact skeleton={<ListLoading rows={2} />}>
        {(list) =>
          list.length ? (
            <ul className="divide-y">
              {list.map((a) => {
                const active = a.status === 'active';
                const failed = active && a.renewal_attempts > 0 && a.auto_renew;
                const end = a.ends_at ? formatDate(a.ends_at, zone) : '';
                return (
                  <li key={a.id} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                    <IconTile icon={icons[a.metric] ?? Package} active={active} tone={failed ? 'negative' : undefined} />
                    <div className="min-w-48 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{a.name}</h3>
                        <Badge tone={failed ? 'negative' : active ? 'positive' : 'pending'}>{failed ? 'Renewal failed' : active ? 'Active' : a.status === 'revoked' ? 'Removed' : 'Expired'}</Badge>
                        {a.complimentary && <Badge tone="info">Complimentary</Badge>}
                      </div>
                      <p className="mt-1 text-label text-fg-muted">
                        {metricAmount(a.metric, a.quantity)}
                        {end && (active ? (a.auto_renew ? ` · Renews ${end}${a.renewal_price_kobo ? ` for ${formatNaira(a.renewal_price_kobo)}` : ''}` : ` · Ends ${end}`) : ` · Ended ${end}`)}
                      </p>
                      {failed && <p className="mt-1 text-label text-negative">We could not charge your card for this renewal. Buy the pack again to use a new payment method.</p>}
                    </div>
                    {manager && (
                      <div className="flex flex-wrap gap-2">
                        {(failed || !active) && onRebuy && (
                          <Button size="sm" variant="secondary" onClick={() => onRebuy(a.code)}>
                            Buy again
                          </Button>
                        )}
                        {active && a.auto_renew && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              cancel.reset();
                              confirm.ask(a);
                            }}
                          >
                            Stop renewal
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <StateView kind="empty" compact title="No add-ons yet" description="Packs you buy appear here with their renewal dates." />
          )
        }
      </QueryState>
      <Confirm
        state={confirm}
        title={(a) => `Stop renewing ${a.name}?`}
        description={(a) => `You keep this allowance until ${a.ends_at ? formatDate(a.ends_at, zone) : 'the end of its period'}. After that it is removed.`}
        confirmLabel="Stop renewal"
        pending={cancel.pending}
        error={cancel.message}
        onConfirm={(a) => cancel.run({ id: a.id })}
      />
    </Panel>
  );
}

export default function AddonsPage() {
  const [params, setParams] = useSearchParams();
  const packs = useEndpoint('addonPacks', {}, { staleTime: 5 * 60_000 });
  const subscription = useSubscription();
  const { config, manager, canBuy, paystack } = useBillingAccess();
  const [buying, setBuying] = useState<AddonPack | null>(null);
  const status = subscription.data?.status;
  const eligible = status === 'active' || status === 'trialing';
  const allowed = canBuy && paystack && eligible;
  const filter = metrics.find((m) => m === params.get('metric'));
  const rebuy = (code: string) => {
    const pack = packs.data?.find((p) => p.code === code);
    if (pack) setBuying(pack);
    else document.getElementById('packs')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <BillingLayout title="Add-ons" description="Add more capacity without changing your plan.">
      <PaymentUnavailable config={config.data} />
      {!!config.error && !config.data && <ErrorState compact error={config.error} onRetry={() => void config.refetch()} retrying={config.isFetching} />}
      {config.data?.configured && !paystack && <Banner tone="neutral">Add-on purchases are not available in this environment.</Banner>}
      {status && !eligible && (
        <Banner tone="warning" title="Renew your plan first" action={<UpgradeLink variant="secondary">Go to plans</UpgradeLink>}>
          Add-on packs need an active plan or trial.
        </Banner>
      )}
      {status === 'trialing' && manager && <Banner tone="info">Add-ons bought during a trial may outlast the trial itself.</Banner>}
      <OwnedAddons onRebuy={allowed ? rebuy : undefined} />
      <section aria-labelledby="packs" className="flex flex-col gap-4">
        <h2 id="packs" className="scroll-mt-24 text-section">
          Available packs
        </h2>
        <QueryState query={packs} skeleton={<CardsLoading count={3} />}>
          {(list) => {
            if (!list.length) {
              return (
                <Card>
                  <StateView kind="empty" title="No packs are on offer" description="If you need more capacity, a larger plan may suit you." action={<UpgradeLink />} />
                </Card>
              );
            }
            const kinds = metrics.filter((m) => list.some((p) => p.metric === m));
            const shown = filter ? list.filter((p) => p.metric === filter) : list;
            return (
              <>
                <div role="group" aria-label="Filter packs" className="flex flex-wrap gap-2">
                  <Chip selected={!filter} onClick={() => setParams({}, { replace: true })}>
                    All
                  </Chip>
                  {kinds.map((m) => (
                    <Chip key={m} selected={filter === m} onClick={() => setParams({ metric: m }, { replace: true })}>
                      {metricLabels[m].label}
                    </Chip>
                  ))}
                </div>
                {shown.length ? (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {shown.map((p) => (
                      <Card key={p.id} as="article" className="flex flex-col gap-4">
                        <div className="flex items-start justify-between gap-3">
                          <IconTile icon={icons[p.metric] ?? Package} active />
                          <Badge tone={p.billing_type === 'monthly' ? 'info' : 'pending'}>{p.billing_type === 'monthly' ? 'Monthly' : plural(p.duration_days ?? 30, 'day')}</Badge>
                        </div>
                        <div className="flex-1">
                          <h3 className="text-card-title">{p.name}</h3>
                          <p className="mt-1 font-medium text-accent-text">+{metricAmount(p.metric, p.quantity)}</p>
                          {p.description && <p className="mt-2 text-label text-fg-soft">{normaliseBrand(p.description)}</p>}
                        </div>
                        <div className="flex items-center justify-between gap-3 border-t pt-4">
                          <p className="font-display text-card-title font-semibold tabular">
                            {formatNaira(p.price_kobo)}
                            {p.billing_type === 'monthly' && <span className="font-sans text-label font-normal text-fg-muted"> / month</span>}
                          </p>
                          {manager && (
                            <Button variant="secondary" disabled={!allowed} onClick={() => setBuying(p)} aria-label={`Buy ${p.name}`}>
                              Buy
                            </Button>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card>
                    <StateView kind="empty" compact title="No packs of this kind" description="Try another filter or look at a larger plan." action={<Button variant="secondary" onClick={() => setParams({}, { replace: true })}>Show all packs</Button>} />
                  </Card>
                )}
              </>
            );
          }}
        </QueryState>
      </section>
      {buying && <BuyAddon key={buying.id} pack={buying} trial={status === 'trialing'} onClose={() => setBuying(null)} />}
    </BillingLayout>
  );
}
