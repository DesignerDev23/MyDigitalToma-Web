import { zodResolver } from '@hookform/resolvers/zod';
import { isApiError, rules, type User } from '@mdt/api';
import { Badge, Banner, Button, Dialog, Field, isValidPassword, OtpInput, PasswordChecklist, PasswordInput } from '@mdt/ui';
import { Copy, KeyRound, ShieldCheck } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { encode } from 'uqr';
import { z } from 'zod';
import { useAction, useInvalidate, useSetCached } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Panel, useCopy } from '../../components/kit';
import { QueryState } from '../../components/states';
import { AccountLayout, AccountSkeleton, SignOutEverywhere, useRetryWait, waitLabel } from './account-layout';

const passwordSchema = z
  .object({ currentPassword: rules.password, newPassword: rules.newPassword })
  .refine((v) => v.currentPassword !== v.newPassword, { path: ['newPassword'], message: 'Choose a password different from your current one' });
type PasswordValues = z.infer<typeof passwordSchema>;

function ChangePassword() {
  const checklist = useId();
  const [changed, setChanged] = useState(false);
  const form = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '' } });
  const next = useWatch({ control: form.control, name: 'newPassword' });
  const change = useAction('changePassword', { inline: true, success: 'Password changed' });
  const wait = useRetryWait(change.error);
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (v) => {
    if (wait > 0) return;
    setChanged(false);
    if (await change.run({ body: { currentPassword: v.currentPassword, newPassword: v.newPassword } })) {
      form.reset();
      change.reset();
      setChanged(true);
    }
  });

  return (
    <Panel title="Change password" icon={KeyRound}>
      <form noValidate onSubmit={submit} className="flex max-w-lg flex-col gap-5">
        {changed && (
          <Banner tone="success" title="Your password has been changed" action={<SignOutEverywhere />} onDismiss={() => setChanged(false)}>
            Other devices are still signed in. Sign out everywhere if you think someone else may have access.
          </Banner>
        )}
        {change.message && <Banner tone="error">{change.message}</Banner>}
        <Field label="Current password" error={errors.currentPassword?.message}>
          <PasswordInput autoComplete="current-password" disabled={change.pending} {...form.register('currentPassword')} />
        </Field>
        <div className="flex flex-col gap-3">
          <Field label="New password" error={errors.newPassword?.message}>
            <PasswordInput autoComplete="new-password" aria-describedby={checklist} disabled={change.pending} {...form.register('newPassword')} />
          </Field>
          <PasswordChecklist id={checklist} value={next} showErrors={!!errors.newPassword && !isValidPassword(next)} />
        </div>
        <Button type="submit" loading={change.pending} loadingLabel="Saving" disabled={wait > 0} className="self-start">
          {waitLabel(wait, 'Change password')}
        </Button>
      </form>
    </Panel>
  );
}

/** Dark modules on white in both themes so authenticator apps can scan it. */
function QrCode({ value }: { value: string }) {
  const qr = useMemo(() => {
    const { data } = encode(value, { border: 4, ecc: 'M' });
    let path = '';
    data.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) path += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { size: data.length, path };
  }, [value]);
  return (
    <div data-theme="light" className="w-fit shrink-0 overflow-hidden rounded-md border bg-card">
      <svg role="img" aria-label="QR code for your authenticator app" viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" className="block size-52">
        <rect width={qr.size} height={qr.size} className="fill-card" />
        <path d={qr.path} className="fill-fg" />
      </svg>
    </div>
  );
}

const codeSchema = z.object({ code: rules.code });

function Setup({ setup, onDone, onCancel }: { setup: { secret: string; otpauthUrl: string }; onDone: () => void; onCancel: () => void }) {
  const copy = useCopy();
  const setCached = useSetCached();
  const form = useForm<z.infer<typeof codeSchema>>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });
  const confirm = useAction('totpConfirm', {
    invalidates: ['me'],
    inline: true,
    success: 'Two-factor authentication is on',
    onSuccess: () => {
      setCached('me', (u) => ({ ...u, totpEnabled: true }));
      onDone();
    },
  });
  const wait = useRetryWait(confirm.error);
  const submit = form.handleSubmit(async (v) => {
    if (wait > 0) return;
    if (!(await confirm.run({ body: { code: v.code } }))) form.setValue('code', '');
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-5 sm:flex-row">
        <QrCode value={setup.otpauthUrl} />
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-fg-soft">Scan this QR code with an authenticator app. If you cannot scan it, enter this key instead.</p>
          <div className="rounded-md bg-subtle p-3">
            <p className="text-label text-fg-muted">Setup key</p>
            <code className="mt-1 block font-mono break-all text-fg select-all">{setup.secret}</code>
          </div>
          <Button variant="secondary" size="sm" icon={Copy} className="self-start" onClick={() => void copy(setup.secret, 'Setup key copied')}>
            Copy key
          </Button>
        </div>
      </div>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4 border-t pt-5">
        <p className="text-label font-semibold text-fg">Enter the 6-digit code from your app</p>
        <Controller
          control={form.control}
          name="code"
          render={({ field, fieldState }) => (
            <OtpInput
              label="Two-factor code"
              value={field.value}
              onChange={(v) => {
                if (confirm.error && wait === 0) confirm.reset();
                field.onChange(v);
              }}
              loading={confirm.pending}
              error={fieldState.error?.message ?? confirm.message}
            />
          )}
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={confirm.pending} loadingLabel="Checking" disabled={wait > 0}>
            {waitLabel(wait, 'Turn on')}
          </Button>
          <Button variant="ghost" disabled={confirm.pending} onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}

const disableSchema = z.object({ password: rules.password, code: rules.code });

function DisableForm({ onDone }: { onDone: () => void }) {
  const setCached = useSetCached();
  const form = useForm<z.infer<typeof disableSchema>>({ resolver: zodResolver(disableSchema), defaultValues: { password: '', code: '' } });
  const disable = useAction('totpDisable', {
    invalidates: ['me'],
    inline: true,
    success: 'Two-factor authentication is off',
    onSuccess: () => {
      setCached('me', (u) => ({ ...u, totpEnabled: false }));
      onDone();
    },
  });
  const wait = useRetryWait(disable.error);
  const submit = form.handleSubmit(async (v) => {
    if (wait > 0) return;
    await disable.run({ body: { password: v.password, code: v.code } });
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {disable.message && <Banner tone="error">{disable.message}</Banner>}
      <Field label="Password" error={form.formState.errors.password?.message}>
        <PasswordInput autoComplete="current-password" disabled={disable.pending} {...form.register('password')} />
      </Field>
      <div className="flex flex-col gap-2">
        <p className="text-label font-semibold text-fg">Code from your authenticator app</p>
        <Controller
          control={form.control}
          name="code"
          render={({ field, fieldState }) => <OtpInput label="Two-factor code" value={field.value} onChange={field.onChange} disabled={disable.pending} error={fieldState.error?.message} />}
        />
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={disable.pending} onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" loading={disable.pending} loadingLabel="Turning off" disabled={wait > 0}>
          {waitLabel(wait, 'Turn off')}
        </Button>
      </div>
    </form>
  );
}

function TwoFactor({ user }: { user: User }) {
  const refresh = useInvalidate();
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [disabling, setDisabling] = useState(false);
  const start = useAction('totpSetup', { inline: true });
  const wait = useRetryWait(start.error);

  const begin = async () => {
    const result = await start.run();
    if (result) {
      setSetup(result);
      // Keep the secret only in this component's state.
      start.reset();
    }
  };
  const conflict = isApiError(start.error) && start.error.status === 409;

  return (
    <Panel
      title="Two-factor authentication"
      icon={ShieldCheck}
      description="Ask for a code from an authenticator app when you sign in."
      action={<Badge tone={user.totpEnabled ? 'positive' : 'pending'}>{user.totpEnabled ? 'On' : 'Off'}</Badge>}
    >
      {user.totpEnabled ? (
        <div className="flex flex-col gap-4">
          <p className="text-fg-soft">Your account is protected with a code from your authenticator app.</p>
          <Button variant="secondary" className="self-start" onClick={() => setDisabling(true)}>
            Turn off two-factor authentication
          </Button>
        </div>
      ) : setup ? (
        <Setup setup={setup} onDone={() => setSetup(null)} onCancel={() => setSetup(null)} />
      ) : (
        <div className="flex flex-col gap-4">
          {start.message && (
            <Banner
              tone="error"
              action={
                conflict && (
                  <Button variant="secondary" size="sm" onClick={() => void refresh('me')}>
                    Refresh
                  </Button>
                )
              }
            >
              {start.message}
            </Banner>
          )}
          <p className="text-fg-soft">You will need an authenticator app on your phone.</p>
          <Button className="self-start" icon={ShieldCheck} loading={start.pending} loadingLabel="Preparing" disabled={wait > 0} onClick={() => void begin()}>
            {waitLabel(wait, 'Set up two-factor authentication')}
          </Button>
        </div>
      )}
      <Dialog open={disabling} onOpenChange={setDisabling} title="Turn off two-factor authentication?" description="Signing in will only need your password.">
        {disabling && <DisableForm onDone={() => setDisabling(false)} />}
      </Dialog>
    </Panel>
  );
}

export default function SecurityPage() {
  const me = useEndpoint('me', {}, { staleTime: 5 * 60_000 });
  return (
    <AccountLayout title="Security" description="Keep your account safe with a strong password and two-factor authentication.">
      <ChangePassword />
      <QueryState query={me} skeleton={<AccountSkeleton label="Loading security settings" />}>
        {(user) => <TwoFactor user={user} />}
      </QueryState>
    </AccountLayout>
  );
}
