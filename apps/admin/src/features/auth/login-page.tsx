import { zodResolver } from '@hookform/resolvers/zod';
import { isApiError, isSessionError, rules } from '@mdt/api';
import type { Body } from '@mdt/api/platform';
import { Banner, Button, Field, Input, OtpInput, PasswordInput, Skeleton, SkeletonBlock, StateView } from '@mdt/ui';
import { QrCode, safeNext, SubmitButton, useCopy } from '@mdt/ui/app';
import { ArrowLeft, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { useApi } from '../../api/context';
import { config } from '../../config';
import { errorMessage } from '../../lib/errors';
import { useSession } from '../../session/session-provider';
import { AuthLayout, useSubmit } from './auth-layout';

const schema = z.object({ email: rules.email, password: rules.password, totpCode: z.union([z.literal(''), rules.code]) });
type Values = z.infer<typeof schema>;
type Credentials = { email: string; password: string };

const isMessage = (error: unknown, message: string) => isApiError(error) && error.message === message;
const expired = (error: unknown) => isApiError(error) && (isSessionError(error) || error.status === 403);
const codeHint = 'That code did not work. Enter the current code from your authenticator app.';

function Setup({ token, onDone, onExpired, onCancel }: { token: string; onDone: () => void; onExpired: () => void; onCancel: () => void }) {
  const api = useApi();
  const copy = useCopy();
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [code, setCode] = useState('');
  const { pending, error, run, wait } = useSubmit();
  const started = useRef(false);

  const load = () => {
    setLoadError(null);
    api.setupTotp(token).then(setSetup, (err: unknown) => (expired(err) ? onExpired() : setLoadError(err)));
  };
  useEffect(() => {
    // Each call replaces the secret, so this runs once per setup.
    if (started.current) return;
    started.current = true;
    load();
  });

  const confirm = (value: string) => {
    if (value.length !== 6 || wait > 0) return;
    void run(async () => {
      try {
        await api.confirmTotp(token, value);
        onDone();
      } catch (err) {
        if (expired(err)) return onExpired();
        setCode('');
        throw err;
      }
    });
  };
  const codeError = isMessage(error, 'Invalid two-factor code') ? codeHint : undefined;

  return (
    <AuthLayout title="Set up two-factor sign-in" description="Every staff account needs an authenticator app.">
      {loadError ? (
        <StateView kind="error" compact description={errorMessage(loadError)} onRetry={load} />
      ) : !setup ? (
        <SkeletonBlock label="Preparing setup" className="flex flex-col gap-4">
          <Skeleton className="size-52 rounded-md" />
          <Skeleton className="h-16" />
        </SkeletonBlock>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            confirm(code);
          }}
        >
          <p className="text-fg-soft">Scan this QR code with your authenticator app, or enter the key.</p>
          <QrCode value={setup.otpauthUrl} />
          <div className="rounded-md bg-subtle p-3">
            <p className="text-label text-fg-muted">Setup key</p>
            <code className="mt-1 block font-mono break-all text-fg select-all">{setup.secret}</code>
            <Button variant="secondary" size="sm" icon={Copy} className="mt-3" onClick={() => void copy(setup.secret, 'Setup key copied')}>
              Copy key
            </Button>
          </div>
          {!!error && !codeError && <Banner tone="error">{errorMessage(error)}</Banner>}
          <p className="text-label font-semibold text-fg">Enter the 6-digit code from your app</p>
          <OtpInput label="Setup code" value={code} onChange={setCode} loading={pending} error={codeError} />
          <SubmitButton pending={pending} wait={wait} label="Confirming">
            Confirm setup
          </SubmitButton>
        </form>
      )}
      <Button variant="ghost" icon={ArrowLeft} className="mt-4 w-full" disabled={pending} onClick={onCancel}>
        Back to sign-in
      </Button>
    </AuthLayout>
  );
}

export default function LoginPage() {
  const session = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '', totpCode: '' } });
  const { pending, error, setError, run, wait } = useSubmit();
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [setup, setSetup] = useState<{ token: string; credentials: Credentials } | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);
  const [code, setCode] = useState('');

  const reset = () => {
    setCredentials(null);
    setSetup(null);
    setCode('');
    setError(null);
    form.setValue('password', '');
    form.setValue('totpCode', '');
  };

  const signIn = (input: Body<'login'>) =>
    run(async () => {
      setNotice(null);
      try {
        const result = await session.login(input);
        if (result.kind === 'setup') {
          setSetup({ token: result.setupToken, credentials: { email: input.email, password: input.password } });
          return;
        }
        void navigate(next, { replace: true });
      } catch (err) {
        if (isMessage(err, 'Two-factor code required')) {
          setCredentials({ email: input.email, password: input.password });
          setCode('');
          return;
        }
        if (isMessage(err, 'Invalid two-factor code')) {
          setCredentials({ email: input.email, password: input.password });
          setCode('');
        }
        throw err;
      }
    });

  if (setup) {
    return (
      <Setup
        token={setup.token}
        onCancel={reset}
        onExpired={() => {
          reset();
          setNotice({ tone: 'warning', text: 'Your setup session expired. Sign in again to continue.' });
        }}
        onDone={() => {
          setCredentials(setup.credentials);
          setSetup(null);
          setCode('');
          setNotice({ tone: 'success', text: 'Two-factor sign-in is on. Enter a code to finish signing in.' });
        }}
      />
    );
  }

  if (credentials) {
    const verify = (value: string) => {
      if (value.length !== 6 || wait > 0) return;
      void signIn({ ...credentials, totpCode: value });
    };
    const codeError = isMessage(error, 'Invalid two-factor code') ? codeHint : undefined;
    return (
      <AuthLayout title="Two-factor check" description="Enter the 6-digit code from your authenticator app.">
        <form
          noValidate
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            verify(code);
          }}
        >
          {notice && !error && <Banner tone={notice.tone}>{notice.text}</Banner>}
          {!!error && !codeError && <Banner tone="error">{errorMessage(error)}</Banner>}
          <OtpInput label="Two-factor code" value={code} onChange={setCode} onComplete={verify} loading={pending} error={codeError} autoFocus />
          <SubmitButton pending={pending} wait={wait} label="Checking code">
            Verify and sign in
          </SubmitButton>
          <Button
            variant="ghost"
            icon={ArrowLeft}
            disabled={pending}
            onClick={() => {
              setNotice(null);
              reset();
            }}
          >
            Use a different account
          </Button>
        </form>
      </AuthLayout>
    );
  }

  const errors = form.formState.errors;
  const banner = notice ?? (session.signedOutReason === 'expired' ? { tone: 'warning' as const, text: 'Your session ended. Sign in again to carry on.' } : null);

  return (
    <AuthLayout title="Staff sign-in" description="Use your staff account. Customer accounts do not work here." footer={<p className="text-label">Forgot your password? Contact a super admin to reset it.</p>}>
      <form noValidate className="flex flex-col gap-5" onSubmit={form.handleSubmit((v) => signIn({ email: v.email, password: v.password, ...(v.totpCode ? { totpCode: v.totpCode } : {}) }))}>
        {banner && !error && <Banner tone={banner.tone}>{banner.text}</Banner>}
        {config.mocks && (
          <Banner tone="info" title="Sample data">
            Sign in as super@example.com, support@example.com or finance@example.com with Password12345 and code 123456. Use new@example.com to try setup.
          </Banner>
        )}
        {!!error && <Banner tone="error">{errorMessage(error)}</Banner>}
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="username" inputMode="email" {...form.register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...form.register('password')} />
        </Field>
        <Field label="Two-factor code" optional error={errors.totpCode?.message} hint="Adding it now saves a sign-in attempt. Leave blank on your first sign-in.">
          <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" {...form.register('totpCode')} />
        </Field>
        <SubmitButton pending={pending} wait={wait} label="Signing in">
          Sign in
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
