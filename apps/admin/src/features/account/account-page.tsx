import { zodResolver } from '@hookform/resolvers/zod';
import { bodies, type Body } from '@mdt/api/platform';
import { Banner, Button, Field, PasswordInput } from '@mdt/ui';
import { NewPasswordField } from '@mdt/ui/app';
import { useForm, useWatch } from 'react-hook-form';
import { useAction, useEndpoint } from '../../api/hooks';
import { Facts, ListLoading, Panel, Status, YesNo } from '../../components/kit';
import { Page, QueryState } from '../../components/states';
import { isStatus } from '../../lib/errors';
import { date } from '../../lib/format';
import { roleLabels } from '../../permissions/permissions';

type Input = Body<'ownPassword'>;

function PasswordForm() {
  const form = useForm<Input>({ resolver: zodResolver(bodies.ownPassword), defaultValues: { currentPassword: '', newPassword: '' } });
  const next = useWatch({ control: form.control, name: 'newPassword' });
  const change = useAction('changePassword', { inline: true, success: 'Password changed', onSuccess: () => form.reset() });
  const { errors, isSubmitted } = form.formState;
  const wrong = isStatus(change.error, 401);
  return (
    <form noValidate className="flex max-w-md flex-col gap-4" onSubmit={form.handleSubmit((body) => change.run({ body }))}>
      {change.message && !wrong && <Banner tone="error">{change.message}</Banner>}
      <Field label="Current password" error={errors.currentPassword?.message ?? (wrong ? change.message : undefined)}>
        <PasswordInput autoComplete="current-password" disabled={change.pending} {...form.register('currentPassword')} />
      </Field>
      <NewPasswordField label="New password" value={next} error={errors.newPassword?.message} showErrors={isSubmitted} disabled={change.pending} {...form.register('newPassword')} />
      <div><Button type="submit" loading={change.pending}>Change password</Button></div>
    </form>
  );
}

export function AccountPage() {
  const me = useEndpoint('me');
  return (
    <Page title="Account" description="Your staff profile and sign-in.">
      <Panel title="Profile">
        <QueryState query={me} compact skeleton={<ListLoading rows={2} />}>
          {(m) => <Facts className="lg:grid-cols-3" items={[['Name', m.full_name], ['Email', m.email], ['Role', roleLabels[m.role]], ['Status', <Status key="s" value={m.status} />], ['Two-factor', <YesNo key="t" value={m.totp_enabled} yes="On" no="Off" />], ['Added', date(m.created_at)]]} />}
        </QueryState>
      </Panel>
      <Panel title="Change password" description="Changing your password signs you out of your other sessions.">
        <PasswordForm />
      </Panel>
    </Page>
  );
}
