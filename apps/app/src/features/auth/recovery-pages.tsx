import { zodResolver } from '@hookform/resolvers/zod';
import { isApiError, rules, type Api } from '@mdt/api';
import { Banner, Button, Field, IconTile, Input, Spinner, StateView } from '@mdt/ui';
import { CircleCheck, LinkIcon, MailCheck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { useApi } from '../../api/context';
import { errorMessage } from '../../lib/errors';
import { useSession } from '../../session/session-provider';
import { AuthLayout, FormError, linkClass, NewPasswordField, SubmitButton, useCooldown, useOneTimeToken, useSubmit } from './auth-layout';

const backToLogin = (
  <Link className={linkClass} to="/login">
    Back to sign in
  </Link>
);

function BadLink({ action }: { action: ReactNode }) {
  return <StateView kind="error" icon={LinkIcon} compact title="This link is not valid" description="It may be incomplete or already used." action={action} />;
}

/* One request per one-time token, even when React mounts the page twice. */
const verifications = new WeakMap<Api, Map<string, Promise<unknown>>>();
function verifyOnce(api: Api, token: string) {
  let map = verifications.get(api);
  if (!map) verifications.set(api, (map = new Map()));
  let pending = map.get(token);
  if (!pending) map.set(token, (pending = api.call('verifyEmail', { body: { token } })));
  return pending;
}

export function VerifyEmailPage() {
  const api = useApi();
  const token = useOneTimeToken();
  const valid = rules.token.safeParse(token).success;
  const [state, setState] = useState<{ status: 'pending' } | { status: 'done' } | { status: 'failed'; error: unknown }>({ status: 'pending' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!valid || !token) return;
    let active = true;
    verifyOnce(api, token).then(
      () => active && setState({ status: 'done' }),
      (error: unknown) => active && setState({ status: 'failed', error }),
    );
    return () => {
      active = false;
    };
  }, [api, token, valid, attempt]);

  const resend = (
    <Button asChild>
      <Link to="/resend-verification">Send a new link</Link>
    </Button>
  );

  return (
    <AuthLayout title={state.status === 'done' ? 'Email verified' : 'Verify your email'}>
      {!valid ? (
        <BadLink action={resend} />
      ) : state.status === 'pending' ? (
        <p role="status" className="flex items-center gap-3 text-fg-soft">
          <Spinner className="text-accent-text" /> Checking your link…
        </p>
      ) : state.status === 'done' ? (
        <div role="status" className="flex flex-col items-start gap-5">
          <IconTile icon={CircleCheck} size="lg" tone="positive" />
          <p>Your account is ready. Sign in to set up monitoring.</p>
          <Button asChild size="lg">
            <Link to="/login?notice=verified">Continue to sign in</Link>
          </Button>
        </div>
      ) : (
        <StateView
          kind="error"
          compact
          title="We could not verify this email"
          description={errorMessage(state.error)}
          onRetry={
            isApiError(state.error) && state.error.retryable
              ? () => {
                  verifications.get(api)?.delete(token!);
                  setState({ status: 'pending' });
                  setAttempt((n) => n + 1);
                }
              : undefined
          }
          action={resend}
        />
      )}
    </AuthLayout>
  );
}

const emailSchema = z.object({ email: rules.email });

function EmailRequest({ title, description, submit, done, send, cooldownSeconds = 0 }: { title: string; description: string; submit: string; done: (email: string) => string; send: (email: string) => Promise<void>; cooldownSeconds?: number }) {
  const location = useLocation();
  const prefill = (location.state as { email?: string } | null)?.email ?? '';
  const form = useForm<{ email: string }>({ resolver: zodResolver(emailSchema), defaultValues: { email: prefill } });
  const { pending, error, run, wait } = useSubmit();
  const cooldown = useCooldown();
  const [sent, setSent] = useState<string | null>(null);

  return (
    <AuthLayout title={title} description={description} footer={backToLogin}>
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit(({ email }) =>
          run(async () => {
            await send(email);
            setSent(email);
            if (cooldownSeconds) cooldown.start(cooldownSeconds * 1000);
          }),
        )}
      >
        {sent && (
          <Banner tone="success" icon={MailCheck}>
            {done(sent)}
          </Banner>
        )}
        <FormError error={error} />
        <Field label="Email" error={form.formState.errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" {...form.register('email')} />
        </Field>
        {cooldown.remaining > 0 ? (
          <Button size="lg" disabled className="w-full">
            Send again in {cooldown.remaining}s
          </Button>
        ) : (
          <SubmitButton pending={pending} wait={wait} label="Sending">
            {sent ? 'Send again' : submit}
          </SubmitButton>
        )}
      </form>
    </AuthLayout>
  );
}

export function ResendVerificationPage() {
  const api = useApi();
  return (
    <EmailRequest
      title="Resend verification"
      description="Enter the email you signed up with and we will send a fresh link."
      submit="Send verification link"
      cooldownSeconds={60}
      done={(email) => `If ${email} still needs verifying, a new link is on its way.`}
      send={async (email) => void (await api.call('resendVerification', { body: { email } }))}
    />
  );
}

export function ForgotPasswordPage() {
  const api = useApi();
  return (
    <EmailRequest
      title="Reset your password"
      description="Enter your email and we will send you a link to choose a new password."
      submit="Send reset link"
      cooldownSeconds={60}
      done={(email) => `If there is an account for ${email}, a reset link is on its way. It works for one hour.`}
      send={async (email) => {
        try {
          await api.call('forgotPassword', { body: { email } });
        } catch (err) {
          if (isApiError(err) && (err.status === 429 || err.retryable || err.status === 400)) throw err;
        }
      }}
    />
  );
}

const resetSchema = z.object({ password: rules.newPassword });

export function ResetPasswordPage() {
  const api = useApi();
  const session = useSession();
  const navigate = useNavigate();
  const token = useOneTimeToken();
  const form = useForm<{ password: string }>({ resolver: zodResolver(resetSchema), defaultValues: { password: '' } });
  const password = useWatch({ control: form.control, name: 'password' });
  const { pending, error, run, wait } = useSubmit();
  const requestNew = (
    <Button asChild variant="secondary" size="sm">
      <Link to="/forgot-password">Request a new link</Link>
    </Button>
  );

  return (
    <AuthLayout title="Choose a new password" description="Saving it signs you out on every device." footer={backToLogin}>
      {!token || !rules.token.safeParse(token).success ? (
        <BadLink action={requestNew} />
      ) : (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={form.handleSubmit((values) =>
            run(async () => {
              await api.call('resetPassword', { body: { token, password: values.password } });
              if (session.status === 'signed-in') api.client.endSession();
              void navigate('/login?notice=reset', { replace: true });
            }),
          )}
        >
          <FormError error={error} action={isApiError(error) && error.status >= 400 && error.status < 429 ? requestNew : undefined} />
          <NewPasswordField label="New password" value={password} error={form.formState.errors.password?.message} showErrors={!!form.formState.errors.password} {...form.register('password')} />
          <SubmitButton pending={pending} wait={wait} label="Saving">
            Save new password
          </SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}

const inviteSchema = z.object({ fullName: rules.name('Full name'), password: rules.newPassword });

export function AcceptInvitationPage() {
  const api = useApi();
  const session = useSession();
  const navigate = useNavigate();
  const token = useOneTimeToken();
  const form = useForm<z.infer<typeof inviteSchema>>({ resolver: zodResolver(inviteSchema), defaultValues: { fullName: '', password: '' } });
  const password = useWatch({ control: form.control, name: 'password' });
  const { pending, error, run, wait } = useSubmit();
  const errors = form.formState.errors;
  const hasAccount = isApiError(error) && error.status === 409;

  return (
    <AuthLayout title="Join your team" description="Create your account to accept this workspace invitation." footer={backToLogin}>
      {!token || !rules.token.safeParse(token).success ? (
        <StateView kind="error" compact icon={LinkIcon} title="This invitation link is not valid" description="Ask the person who invited you to send a new one." />
      ) : (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={form.handleSubmit((values) =>
            run(async () => {
              await api.call('acceptInvitation', { body: { token, ...values } });
              if (session.status === 'signed-in') await session.logout();
              void navigate('/login?notice=invited', { replace: true });
            }),
          )}
        >
          {session.status === 'signed-in' && !error && <Banner>You are signed in as {session.user?.email}. Accepting this invitation creates a separate account for the invited email and signs you out here.</Banner>}
          {hasAccount ? (
            <Banner
              tone="warning"
              title="This email already has an account"
              action={
                <Button asChild size="sm" variant="secondary">
                  <Link to="/login">Sign in</Link>
                </Button>
              }
            >
              Existing accounts cannot join another workspace through an invitation yet. Ask the person who invited you to invite a different email address.
            </Banner>
          ) : (
            <FormError error={error} />
          )}
          <Field label="Full name" error={errors.fullName?.message}>
            <Input autoComplete="name" {...form.register('fullName')} />
          </Field>
          <NewPasswordField value={password} error={errors.password?.message} showErrors={!!errors.password} {...form.register('password')} />
          <SubmitButton pending={pending} wait={wait} label="Joining">
            Accept invitation
          </SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
