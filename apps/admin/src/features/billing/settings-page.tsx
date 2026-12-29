import { planCodes, type Body, type PlatformResponse } from '@mdt/api/platform';
import { Banner, Button, ConfirmDialog } from '@mdt/ui';
import { useState } from 'react';
import { useAction, useEndpoint } from '../../api/hooks';
import { buildBody, FormFields, useBodyForm, validateInto, type FieldSpec } from '../../components/form';
import { Panel } from '../../components/kit';
import { Page, PageSkeleton, QueryState } from '../../components/states';
import { options } from '../../lib/format';
import { useCan } from '../../permissions/gate';

type Settings = PlatformResponse<'commerceSettings'>;

function groups(s: Settings): Array<{ title: string; description?: string; fields: FieldSpec[] }> {
  const text = (name: keyof Settings, label: string): FieldSpec => ({ name, label, initial: s[name], keepEmpty: true, optional: true });
  const int = (name: keyof Settings, label: string, hint?: string): FieldSpec => ({ name, label, kind: 'int', initial: s[name], hint });
  const toggle = (name: keyof Settings, label: string, hint?: string): FieldSpec => ({ name, label, kind: 'switch', initial: s[name], hint });
  return [
    {
      title: 'Company details',
      description: 'Printed on invoices.',
      fields: [{ name: 'companyName', label: 'Company name', initial: s.companyName }, { ...text('companyEmail', 'Company email'), kind: 'email' }, { ...text('companyAddress', 'Address'), wide: true }, text('companyPhone', 'Phone'), text('companyRegistration', 'Registration number'), text('taxId', 'Tax ID')],
    },
    { title: 'Tax', fields: [{ name: 'vat', maps: 'vatRateBps', label: 'VAT rate (%)', hint: 'VAT is included in prices. 0 to 50.', initial: s.vatRateBps / 100 }] },
    {
      title: 'Trials and reminders',
      fields: [
        { name: 'trialDays', label: 'Trial days', kind: 'int', optional: true, nullable: true, placeholder: 'Server default', hint: 'Leave blank for the server default.', initial: s.trialDays },
        { name: 'trialPlanCode', label: 'Trial plan', kind: 'select', options: options(planCodes), initial: s.trialPlanCode },
        int('trialReminderHours', 'Trial reminder (hours before)', '1 to 168'),
        int('renewalReminderDays', 'Renewal reminder (days before)', '1 to 14'),
      ],
    },
    { title: 'Referrals', fields: [toggle('referralsEnabled', 'Referrals enabled'), int('referrerRewardMonths', 'Referrer reward (months)', '0 to 12'), int('referredRewardMonths', 'Referred workspace reward (months)', '0 to 12')] },
    { title: 'Customer emails', fields: [toggle('usageEmailsEnabled', 'Usage emails'), toggle('billingEmailsEnabled', 'Billing emails')] },
  ];
}

export function commerceBody(body: Record<string, unknown>) {
  const { vat, ...rest } = body;
  return vat === undefined ? rest : { ...rest, vatRateBps: Math.round(Number(vat) * 100) };
}

function SettingsForm({ settings }: { settings: Settings }) {
  const editable = useCan().call('updateCommerceSettings');
  const sections = groups(settings);
  const fields = sections.flatMap((g) => g.fields);
  const form = useBodyForm(fields);
  const [pending, setPending] = useState<Body<'commerceSettings'> | null>(null);
  const [problem, setProblem] = useState<string>();
  const save = useAction('updateCommerceSettings', { inline: true, success: 'Commerce settings saved', invalidates: ['commerceSettings'] });

  const submit = () => {
    setProblem(undefined);
    save.reset();
    const values = form.getValues();
    const raw = buildBody(fields, values, true);
    if (values.vat !== String(settings.vatRateBps / 100) && raw.vat === undefined) {
      form.setError('vat', { message: 'This is required' });
      return;
    }
    const body = commerceBody(raw);
    const checked = validateInto(form, 'commerceSettings', fields, body);
    if (!checked.ok) {
      if (checked.errors.vat) form.setError('vat', { message: 'Enter a percentage from 0 to 50' });
      setProblem(checked.general || 'Check the highlighted fields.');
      return;
    }
    if (!Object.keys(body).length) return setProblem('Nothing has changed.');
    setPending(body as Body<'commerceSettings'>);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {!editable && <Banner tone="info">Only a super admin can change these settings.</Banner>}
      {problem && <Banner tone="error">{problem}</Banner>}
      <div className="grid gap-5 xl:grid-cols-2">
        {sections.map((g) => (
          <Panel key={g.title} title={g.title} description={g.description}>
            <FormFields fields={g.fields} form={form} disabled={!editable || save.pending} />
          </Panel>
        ))}
      </div>
      {editable && (
        <div className="flex gap-3">
          <Button type="submit">Save settings</Button>
          <Button variant="secondary" onClick={() => { form.reset(); setProblem(undefined); }}>Discard changes</Button>
        </div>
      )}
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => !o && !save.pending && setPending(null)}
        title="Save commerce settings?"
        description={`${Object.keys(pending ?? {}).length} setting(s) will change for every customer.`}
        confirmLabel="Save settings"
        destructive={false}
        loading={save.pending}
        error={save.message}
        onConfirm={async () => {
          if (pending && (await save.run({ body: pending }))) setPending(null);
        }}
      />
    </form>
  );
}

export function CommerceSettingsPage() {
  const settings = useEndpoint('commerceSettings');
  return (
    <Page title="Commerce settings" description="Invoice details, tax, trials, referrals and customer emails.">
      <QueryState query={settings} skeleton={<PageSkeleton />}>{(s) => <SettingsForm key={JSON.stringify(s)} settings={s} />}</QueryState>
    </Page>
  );
}
