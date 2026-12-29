import { rules, type Referrals } from '@mdt/api';
import { Badge, Banner, Button, Card, Field, formatDate, InkPanel, Input, Skeleton, SkeletonBlock, StateView, type StatusTone } from '@mdt/ui';
import { Copy, Gift, Mail, MessageCircle, Share2, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAction, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { ExternalLinkTo, Panel, useCopy } from '../../components/kit';
import { QueryState } from '../../components/states';
import { normaliseBrand } from '../../lib/errors';
import { humanise, plural } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { BillingLayout } from './billing-layout';

const referralTone: Record<string, StatusTone> = { pending: 'info', rewarded: 'positive', rejected: 'pending' };
const rewardTone: Record<string, StatusTone> = { available: 'info', applying: 'warning', applied: 'positive', void: 'pending' };

function Share({ data }: { data: Referrals }) {
  const copy = useCopy();
  const message = `I use MyDigitalToma to keep track of every mention. Join with my link: ${data.link}`;
  const share = async () => {
    try {
      await navigator.share({ title: 'MyDigitalToma', text: 'Join me on MyDigitalToma.', url: data.link });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy(data.link, 'Referral link copied');
    }
  };
  return (
    <InkPanel as="section" className="rounded-xl" contentClassName="flex flex-col gap-6 p-6 sm:p-8">
      <div className="max-w-2xl">
        <p className="eyebrow">Referral programme</p>
        <h2 className="mt-2 text-section">Earn {plural(data.referrerRewardMonths, 'free month')} for each referral</h2>
        <p className="mt-2 text-fg-soft">
          {data.referredRewardMonths > 0 && `The workspace you invite gets ${plural(data.referredRewardMonths, 'free month')} too. `}
          Rewards are added to an active subscription automatically after the referred workspace pays for its first plan.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-card/40 px-4 py-3">
          <div>
            <p className="text-label text-fg-muted">Your code</p>
            <p className="font-mono text-card-title font-semibold tracking-widest">{data.code}</p>
          </div>
          <Button size="sm" variant="secondary" icon={Copy} onClick={() => void copy(data.code, 'Referral code copied')}>
            Copy code
          </Button>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-4 rounded-md border border-border bg-card/40 px-4 py-3">
          <div className="min-w-0">
            <p className="text-label text-fg-muted">Your link</p>
            <p className="truncate font-medium">{data.link}</p>
          </div>
          <Button size="sm" variant="secondary" icon={Copy} onClick={() => void copy(data.link, 'Referral link copied')}>
            Copy link
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {typeof navigator.share === 'function' && (
          <Button icon={Share2} onClick={() => void share()}>
            Share
          </Button>
        )}
        <ExternalLinkTo href={`https://wa.me/?text=${encodeURIComponent(message)}`}>
          <MessageCircle aria-hidden="true" size={16} strokeWidth={1.75} />
          WhatsApp
        </ExternalLinkTo>
        <a href={`mailto:?subject=${encodeURIComponent('Try MyDigitalToma')}&body=${encodeURIComponent(message)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-sm font-medium text-accent-text hover:underline">
          <Mail aria-hidden="true" size={16} strokeWidth={1.75} />
          Email
        </a>
      </div>
    </InkPanel>
  );
}

function ApplyCode() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const apply = useAction('applyReferral', { invalidates: ['referrals'], inline: true, success: (r) => normaliseBrand(r.message) });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = rules.referralCode.safeParse(code);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    void apply.run({ body: { code: parsed.data.toUpperCase() } });
  };
  return (
    <Panel title="Were you referred?" description="Add a referral code before your first payment. This can be done once.">
      <form onSubmit={submit} noValidate className="flex max-w-lg flex-col gap-3 sm:flex-row sm:items-start">
        <Field label="Referral code" error={error ?? apply.message} className="flex-1">
          <Input
            value={code}
            maxLength={16}
            autoComplete="off"
            disabled={apply.pending}
            onChange={(e) => {
              setCode(e.target.value);
              setError(undefined);
              if (apply.error) apply.reset();
            }}
          />
        </Field>
        <Button type="submit" className="sm:mt-[1.625rem]" loading={apply.pending} disabled={!code.trim()}>
          Apply code
        </Button>
      </form>
    </Panel>
  );
}

export default function ReferralsPage() {
  const referrals = useEndpoint('referrals');
  const manager = useCan()('billing.manage');
  const invoices = useEndpoint('invoices', {}, { enabled: manager });
  const zone = useTimeZone();
  const copy = useCopy();
  return (
    <BillingLayout title="Referrals" description="Invite other teams and earn free months.">
      <QueryState query={referrals} skeleton={<SkeletonBlock label="Loading referrals"><Skeleton className="h-72 rounded-xl" /></SkeletonBlock>}>
        {(data) => {
          const canApply = manager && data.enabled && !data.referredBy && !!invoices.data && !invoices.data.some((i) => i.status === 'paid' && i.provider !== 'stub');
          return (
            <>
              {data.enabled ? (
                <Share data={data} />
              ) : (
                <Banner tone="neutral" title="The referral programme is paused">
                  New referrals cannot be added right now. Rewards you already earned are kept.
                </Banner>
              )}
              {data.referredBy && (
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <p>This workspace joined through a referral.</p>
                  <Badge tone={referralTone[data.referredBy.status] ?? 'pending'}>{humanise(data.referredBy.status)}</Badge>
                </Card>
              )}
              {canApply && <ApplyCode />}
              <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="Workspaces you referred" icon={Users}>
                  {data.referrals.length ? (
                    <ul className="divide-y">
                      {data.referrals.map((r) => (
                        <li key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{r.organization_name}</p>
                            <p className="text-label text-fg-muted">{r.rewarded_at ? `Rewarded ${formatDate(r.rewarded_at, zone)}` : `Joined ${formatDate(r.created_at, zone)}`}</p>
                          </div>
                          <Badge tone={referralTone[r.status]}>{r.status === 'pending' ? 'Awaiting payment' : humanise(r.status)}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <StateView
                      kind="empty"
                      compact
                      title="No referrals yet"
                      description={data.enabled ? 'Share your link with a team that follows its coverage.' : 'Referrals will appear here once the programme resumes.'}
                      action={data.enabled ? <Button variant="secondary" icon={Copy} onClick={() => void copy(data.link, 'Referral link copied')}>Copy your link</Button> : undefined}
                    />
                  )}
                </Panel>
                <Panel title="Your rewards" icon={Gift}>
                  {data.rewards.length ? (
                    <ul className="divide-y">
                      {data.rewards.map((r) => (
                        <li key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                          <div>
                            <p className="font-medium">{plural(r.months, 'free month')}</p>
                            <p className="text-label text-fg-muted">{r.applied_at ? `Added ${formatDate(r.applied_at, zone)}` : `Earned ${formatDate(r.created_at, zone)}`}</p>
                          </div>
                          <Badge tone={rewardTone[r.status]}>{r.status === 'available' ? 'Waiting for an active plan' : humanise(r.status)}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <StateView kind="empty" compact title="No rewards yet" description="Free months show up here after a referred workspace pays." />
                  )}
                </Panel>
              </div>
            </>
          );
        }}
      </QueryState>
    </BillingLayout>
  );
}
