import { zodResolver } from '@hookform/resolvers/zod';
import { rules, type Organization, type OrganizationUpdate } from '@mdt/api';
import { Banner, Button, Combobox, Field, formatDate, Input, Skeleton, SkeletonBlock } from '@mdt/ui';
import { Building2, Info } from 'lucide-react';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useAction, useOrganization, useSetCached } from '../../api/actions';
import { ExternalLinkTo, Fact, Panel, TextLink } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { humanise, languageLabel, normaliseUrl } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { useSession } from '../../session/session-provider';

const zoneLabel = (zone: string) => zone.replaceAll('_', ' ');

function isZone(zone: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function schemaFor(org: Organization) {
  const brand = rules.name('Brand name');
  return z.object({
    name: rules.name('Workspace name'),
    brandName: org.brand_name
      ? brand
      : z
          .string()
          .trim()
          .superRefine((v, ctx) => {
            const issue = v ? brand.safeParse(v).error?.issues[0] : undefined;
            if (issue) ctx.addIssue({ code: 'custom', message: issue.message });
          }),
    website: z
      .string()
      .trim()
      .refine((v) => !!v || !org.website, 'A website can be replaced but not removed')
      .refine((v) => !v || v === org.website || !!normaliseUrl(v), 'Enter a valid website address'),
    industry: z
      .string()
      .trim()
      .max(120, 'Industry can be up to 120 characters')
      .refine((v) => !!v || !org.industry, 'An industry can be replaced but not removed'),
    timezone: z.string().min(1, 'Choose a time zone').max(64, 'Choose a time zone').refine(isZone, 'Choose a valid time zone'),
  });
}
type Values = z.infer<ReturnType<typeof schemaFor>>;

const valuesOf = (org: Organization): Values => ({
  name: org.name,
  brandName: org.brand_name ?? '',
  website: org.website ?? '',
  industry: org.industry ?? '',
  timezone: org.timezone,
});

/** Only fields that differ from the saved workspace. */
function changes(org: Organization, v: Values): OrganizationUpdate {
  const body: OrganizationUpdate = {};
  const name = v.name.trim();
  const brandName = v.brandName.trim();
  const website = v.website.trim();
  const industry = v.industry.trim();
  if (name !== org.name) body.name = name;
  if (brandName && brandName !== org.brand_name) body.brandName = brandName;
  if (website && website !== (org.website ?? '').trim()) {
    const url = normaliseUrl(website);
    if (url && url !== org.website) body.website = url;
  }
  if (industry && industry !== org.industry) body.industry = industry;
  if (v.timezone !== org.timezone) body.timezone = v.timezone;
  return body;
}

function SettingsForm({ org }: { org: Organization }) {
  const setCached = useSetCached();
  const { refreshWorkspaces } = useSession();
  const schema = useMemo(() => schemaFor(org), [org]);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: valuesOf(org) });
  const [name, brandName, website, industry, timezone] = useWatch({ control: form.control, name: ['name', 'brandName', 'website', 'industry', 'timezone'] });
  const dirty = Object.keys(changes(org, { name, brandName, website, industry, timezone })).length > 0 || (!website.trim() && !!org.website) || (!industry.trim() && !!org.industry) || (!brandName.trim() && !!org.brand_name);
  const save = useAction('updateOrganization', {
    invalidates: ['audit'],
    inline: true,
    success: 'Workspace settings saved',
    onSuccess: (next, args) => {
      setCached('organization', () => next);
      form.reset(valuesOf(next));
      if (args.body?.name) void refreshWorkspaces().catch(() => undefined);
    },
  });
  const zones = useMemo(() => {
    const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Africa/Lagos'];
    return [...new Set(['Africa/Lagos', 'UTC', org.timezone, ...all])].filter((z) => z.length <= 64).map((z) => ({ value: z, label: zoneLabel(z) }));
  }, [org.timezone]);
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (v) => {
    const body = changes(org, v);
    if (Object.keys(body).length) await save.run({ body });
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {save.message && <Banner tone="error">{save.message}</Banner>}
      <fieldset disabled={save.pending} className="grid min-w-0 gap-5 sm:grid-cols-2">
        <Field label="Workspace name" required hint="Shown to your team in the workspace switcher." error={errors.name?.message}>
          <Input maxLength={120} autoComplete="off" {...form.register('name')} />
        </Field>
        <Field label="Brand name" required={!!org.brand_name} optional={!org.brand_name} hint="The brand this workspace monitors." error={errors.brandName?.message}>
          <Input maxLength={120} autoComplete="organization" {...form.register('brandName')} />
        </Field>
        <Field label="Website" optional={!org.website} hint={org.website ? 'You can replace this address, but not remove it.' : undefined} error={errors.website?.message}>
          <Input inputMode="url" autoComplete="url" placeholder="yourbrand.com" {...form.register('website')} />
        </Field>
        <Field label="Industry" optional={!org.industry} hint={org.industry ? 'You can replace this, but not remove it.' : undefined} error={errors.industry?.message}>
          <Input maxLength={120} autoComplete="off" placeholder="Food and drink" {...form.register('industry')} />
        </Field>
        <Field label="Time zone" required hint="Dates across the app use this time zone." error={errors.timezone?.message}>
          <Controller
            control={form.control}
            name="timezone"
            render={({ field }) => <Combobox value={field.value} onValueChange={field.onChange} options={zones} label="Time zone" emptyText="No matching time zone" disabled={save.pending} />}
          />
        </Field>
      </fieldset>
      <div className="flex flex-wrap gap-3 border-t pt-5">
        <Button type="submit" loading={save.pending} loadingLabel="Saving" disabled={!dirty}>
          Save changes
        </Button>
        <Button
          variant="ghost"
          disabled={!dirty || save.pending}
          onClick={() => {
            save.reset();
            form.reset(valuesOf(org));
          }}
        >
          Discard changes
        </Button>
      </div>
    </form>
  );
}

function ReadOnlySettings({ org }: { org: Organization }) {
  return (
    <div className="flex flex-col gap-5">
      <Banner tone="neutral">Only workspace owners and admins can change these settings.</Banner>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Fact label="Workspace name">{org.name}</Fact>
        <Fact label="Brand name">{org.brand_name || 'Not set'}</Fact>
        <Fact label="Website">{org.website ? <ExternalLinkTo href={org.website} className="break-all">{org.website}</ExternalLinkTo> : 'Not set'}</Fact>
        <Fact label="Industry">{org.industry || 'Not set'}</Fact>
        <Fact label="Time zone">{zoneLabel(org.timezone)}</Fact>
      </dl>
    </div>
  );
}

export default function WorkspaceSettingsPage() {
  useTitle('Workspace settings');
  const org = useOrganization();
  const edit = useCan()('org.update');
  return (
    <>
      <PageHeader eyebrow="Workspace" title="Workspace settings" description="Your workspace name, brand details and time zone." />
      <QueryState
        query={org}
        skeleton={
          <SkeletonBlock label="Loading workspace settings" className="depth-card p-surface flex max-w-3xl flex-col gap-5 rounded-lg">
            <Skeleton className="h-6 w-48" />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-11 rounded-md" />
            ))}
          </SkeletonBlock>
        }
      >
        {(o) => {
          const languages = o.languages.length ? o.languages : o.default_language ? [o.default_language] : [];
          return (
            <div className="flex max-w-3xl flex-col gap-6">
              <Panel title="Workspace and brand" icon={Building2}>
                {edit ? <SettingsForm key={o.id} org={o} /> : <ReadOnlySettings org={o} />}
              </Panel>
              <Panel title="About this workspace" icon={Info}>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Fact label="Status">{humanise(o.status)}</Fact>
                  <Fact label="Country">{o.country_code}</Fact>
                  <Fact label="Languages">{languages.length ? languages.map(languageLabel).join(', ') : 'Not set'}</Fact>
                  <Fact label="Setup">{o.onboarding_completed_at ? `Completed ${formatDate(o.onboarding_completed_at, isZone(o.timezone) ? o.timezone : undefined)}` : 'Not finished yet'}</Fact>
                </dl>
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 border-t pt-4">
                  <TextLink to="/settings/team">Manage team</TextLink>
                  <TextLink to="/reports">Automatic reports</TextLink>
                  <TextLink to="/billing">Billing</TextLink>
                </div>
              </Panel>
            </div>
          );
        }}
      </QueryState>
    </>
  );
}
