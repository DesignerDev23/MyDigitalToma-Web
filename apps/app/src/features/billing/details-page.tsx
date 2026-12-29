import { zodResolver } from '@hookform/resolvers/zod';
import type { BillingProfile } from '@mdt/api';
import { Banner, Button, Field, Input, Skeleton, SkeletonBlock, Switch, Textarea } from '@mdt/ui';
import { BellRing, FilePen } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAction, useSetCached } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Fact, Panel } from '../../components/kit';
import { QueryState } from '../../components/states';
import { useCan } from '../../permissions/gate';
import { BillingLayout } from './billing-layout';

const schema = z.object({
  billingName: z.string().trim().max(120, 'Use up to 120 characters'),
  billingAddress: z.string().trim().max(300, 'Use up to 300 characters'),
  billingTaxId: z.string().trim().max(60, 'Use up to 60 characters'),
});
type Values = z.infer<typeof schema>;

const valuesOf = (p: BillingProfile): Values => ({ billingName: p.billing_name ?? '', billingAddress: p.billing_address ?? '', billingTaxId: p.billing_tax_id ?? '' });

function ProfileForm({ profile }: { profile: BillingProfile }) {
  const setCached = useSetCached();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: valuesOf(profile) });
  const save = useAction('updateBillingProfile', {
    inline: true,
    success: 'Billing details saved',
    onSuccess: (p) => {
      setCached('billingProfile', () => p);
      form.reset(valuesOf(p));
    },
  });
  const { errors, isDirty } = form.formState;
  const submit = form.handleSubmit((v) => {
    const before = valuesOf(profile);
    const body: Partial<Record<keyof Values, string | null>> = {};
    for (const key of Object.keys(v) as Array<keyof Values>) if (v[key] !== before[key]) body[key] = v[key] || null;
    if (!Object.keys(body).length) return form.reset(before);
    void save.run({ body });
  });
  return (
    <form onSubmit={submit} noValidate className="flex max-w-xl flex-col gap-5">
      <Field label="Billing name" optional error={errors.billingName?.message} hint="Leave empty to use your workspace name.">
        <Input autoComplete="organization" maxLength={120} {...form.register('billingName')} />
      </Field>
      <Field label="Billing address" optional error={errors.billingAddress?.message}>
        <Textarea autoComplete="street-address" rows={3} maxLength={300} {...form.register('billingAddress')} />
      </Field>
      <Field label="Tax ID" optional error={errors.billingTaxId?.message} hint="For example your TIN.">
        <Input maxLength={60} {...form.register('billingTaxId')} />
      </Field>
      {save.message && <Banner tone="error">{save.message}</Banner>}
      <div className="flex gap-2">
        <Button type="submit" loading={save.pending} disabled={!isDirty}>
          Save details
        </Button>
        {isDirty && (
          <Button variant="ghost" disabled={save.pending} onClick={() => form.reset(valuesOf(profile))}>
            Discard
          </Button>
        )}
      </div>
    </form>
  );
}

function UsageEmails({ profile, manager }: { profile: BillingProfile; manager: boolean }) {
  const setCached = useSetCached();
  const save = useAction('updateBillingProfile', {
    success: (p) => (p.usage_emails ? 'Usage emails turned on' : 'Usage emails turned off'),
    onSuccess: (p) => setCached('billingProfile', () => p),
  });
  return (
    <Panel title="Usage alerts" icon={BellRing}>
      <Switch
        label="Usage emails"
        description="Email owners and admins when this workspace reaches 80% and 100% of an allowance."
        checked={profile.usage_emails}
        disabled={!manager}
        loading={save.pending}
        onCheckedChange={(usageEmails) => void save.run({ body: { usageEmails } })}
      />
    </Panel>
  );
}

export default function BillingDetailsPage() {
  const profile = useEndpoint('billingProfile');
  const manager = useCan()('billing.manage');
  return (
    <BillingLayout title="Billing details" description="The information printed on your future receipts.">
      <QueryState query={profile} skeleton={<SkeletonBlock label="Loading billing details"><Skeleton className="h-80 rounded-lg" /></SkeletonBlock>}>
        {(p) => (
          <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
            <Panel title="Receipt details" icon={FilePen} description="Changes apply to future receipts only.">
              {manager ? (
                <ProfileForm profile={p} />
              ) : (
                <dl className="flex flex-col gap-4">
                  <Fact label="Billing name">{p.billing_name || 'Workspace name'}</Fact>
                  <Fact label="Billing address">{p.billing_address || 'Not set'}</Fact>
                  <Fact label="Tax ID">{p.billing_tax_id || 'Not set'}</Fact>
                </dl>
              )}
            </Panel>
            <UsageEmails profile={p} manager={manager} />
          </div>
        )}
      </QueryState>
    </BillingLayout>
  );
}
