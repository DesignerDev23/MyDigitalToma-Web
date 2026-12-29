import { zodResolver } from '@hookform/resolvers/zod';
import { isApiError, rules, type LoginInput } from '@mdt/api';
import { Banner, Button, Field, Input, OtpInput, PasswordInput } from '@mdt/ui';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { errorMessage } from '../../lib/errors';
import { useSession } from '../../session/session-provider';
import { AuthLayout, FormError, linkClass, safeNext, SubmitButton, useSubmit } from './auth-layout';

const schema = z.object({ email: rules.email, password: rules.password });
type Values = z.infer<typeof schema>;

const notices: Record<string, string> = {
  verified: 'Your email is verified. Sign in to continue.',
  reset: 'Your password has been changed. Sign in with the new one.',
  invited: 'You have joined the workspace. Sign in to continue.',
};

export default function LoginPage() {
  const session = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const notice = notices[params.get('notice') ?? ''] ?? (session.signedOutReason === 'expired' ? 'Your session ended. Sign in again to carry on.' : undefined);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const { pending, error, setError, run, wait } = useSubmit();
  const [credentials, setCredentials] = useState<Values | null>(null);
  const [code, setCode] = useState('');

  const signIn = (input: LoginInput) =>
    run(async () => {
      try {
        await session.login(input);
        void navigate(next, { replace: true });
      } catch (err) {
        if (isApiError(err) && err.message === 'Two-factor code required') {
          setCredentials({ email: input.email, password: input.password });
          setCode('');
          return;
        }
        if (isApiError(err) && err.message === 'Invalid two-factor code') setCode('');
        throw err;
      }
    });

  const verifyCode = (value: string) => {
    if (!credentials || value.length !== 6 || wait > 0) return;
    void signIn({ ...credentials, totpCode: value });
  };

  if (credentials) {
    const codeError = isApiError(error) && error.message === 'Invalid two-factor code' ? 'That code did not work. Enter the current code from your authenticator app.' : undefined;
    return (
      <AuthLayout title="Two-factor check" description="Enter the 6-digit code from your authenticator app.">
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            verifyCode(code);
          }}
        >
          {Boolean(error) && !codeError && <Banner tone="error">{errorMessage(error)}</Banner>}
          <OtpInput label="Two-factor code" value={code} onChange={setCode} onComplete={verifyCode} loading={pending} error={codeError} autoFocus />
          <SubmitButton pending={pending} wait={wait} label="Checking code">
            Verify and sign in
          </SubmitButton>
          <Button
            variant="ghost"
            icon={ArrowLeft}
            disabled={pending}
            onClick={() => {
              setCredentials(null);
              setError(null);
              form.setValue('password', '');
            }}
          >
            Use a different account
          </Button>
        </form>
      </AuthLayout>
    );
  }

  const needsVerification = isApiError(error) && /verify your email/i.test(error.message);
  const errors = form.formState.errors;

  return (
    <AuthLayout
      title="Welcome back"
      description="Sign in to see what has been said."
      footer={
        <p>
          New to MyDigitalToma?{' '}
          <Link className={linkClass} to="/signup">
            Create an account
          </Link>
        </p>
      }
    >
      <form noValidate className="flex flex-col gap-5" onSubmit={form.handleSubmit((values) => signIn(values))}>
        {notice && !error && <Banner tone="success">{notice}</Banner>}
        {needsVerification ? (
          <Banner
            tone="warning"
            title="Verify your email first"
            action={
              <Button asChild variant="secondary" size="sm">
                <Link to="/resend-verification" state={{ email: form.getValues('email') }}>
                  <MailCheck aria-hidden size={16} strokeWidth={1.75} /> Resend link
                </Link>
              </Button>
            }
          >
            Open the link we emailed you, then sign in.
          </Banner>
        ) : (
          <FormError error={error} />
        )}
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="username" inputMode="email" {...form.register('email')} />
        </Field>
        <Field
          label="Password"
          error={errors.password?.message}
          action={
            <Link className={`${linkClass} text-label`} to="/forgot-password">
              Forgot password?
            </Link>
          }
        >
          <PasswordInput autoComplete="current-password" {...form.register('password')} />
        </Field>
        <SubmitButton pending={pending} wait={wait} label="Signing in">
          Sign in
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
