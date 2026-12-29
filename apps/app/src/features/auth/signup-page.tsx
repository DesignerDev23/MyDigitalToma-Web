import { zodResolver } from '@hookform/resolvers/zod';
import { isApiError, rules } from '@mdt/api';
import { Button, Field, IconTile, Input } from '@mdt/ui';
import { MailCheck, TicketPercent } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';
import { useApi } from '../../api/context';
import { websiteLink } from '../../config';
import { AuthLayout, FormError, linkClass, NewPasswordField, SubmitButton, useSubmit } from './auth-layout';

const schema = z.object({
  fullName: rules.name('Full name'),
  organizationName: rules.name('Workspace name'),
  email: rules.email,
  password: rules.newPassword,
  referralCode: z
    .string()
    .trim()
    .refine((v) => !v || rules.referralCode.safeParse(v).success, 'Referral codes have 6 to 16 letters and numbers'),
});
type Values = z.infer<typeof schema>;

export default function SignupPage() {
  const api = useApi();
  const [params] = useSearchParams();
  const referral = params.get('ref')?.trim() ?? '';
  const [showReferral, setShowReferral] = useState(!!referral);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', organizationName: '', email: '', password: '', referralCode: referral },
  });
  const password = useWatch({ control: form.control, name: 'password' });
  const { pending, error, setError, run, wait } = useSubmit();
  const errors = form.formState.errors;

  const removeReferral = () => {
    form.setValue('referralCode', '', { shouldValidate: true });
    setShowReferral(false);
    setError(null);
  };

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" description={`We sent a verification link to ${sentTo}.`}>
        <div className="depth-card flex flex-col items-start gap-4 rounded-lg p-6" role="status">
          <IconTile icon={MailCheck} size="lg" active />
          <p>Open the link within 24 hours to verify your email, then sign in to set up your workspace.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/login">Go to sign in</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/resend-verification" state={{ email: sentTo }}>
                Resend email
              </Link>
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  const referralFailed = isApiError(error) && /referral/i.test(error.message);
  const exists = isApiError(error) && error.status === 409;

  return (
    <AuthLayout
      title="Start your record"
      description="Create an account and a workspace for your brand."
      footer={
        <p>
          Already have an account?{' '}
          <Link className={linkClass} to="/login">
            Sign in
          </Link>
        </p>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit((values) =>
          run(async () => {
            await api.call('register', { body: { ...values, referralCode: values.referralCode || undefined } });
            setSentTo(values.email);
          }),
        )}
      >
        <FormError
          error={error}
          action={
            referralFailed ? (
              <Button size="sm" variant="secondary" onClick={removeReferral}>
                Remove referral code
              </Button>
            ) : exists ? (
              <Button asChild size="sm" variant="secondary">
                <Link to="/login">Sign in</Link>
              </Button>
            ) : undefined
          }
        />
        <Field label="Full name" error={errors.fullName?.message}>
          <Input autoComplete="name" {...form.register('fullName')} />
        </Field>
        <Field label="Work email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" {...form.register('email')} />
        </Field>
        <Field label="Workspace name" hint="Usually your company, client or organisation." error={errors.organizationName?.message}>
          <Input autoComplete="organization" {...form.register('organizationName')} />
        </Field>
        <NewPasswordField value={password} error={errors.password?.message} showErrors={!!errors.password} {...form.register('password')} />
        {showReferral ? (
          <Field
            label="Referral code"
            optional
            error={errors.referralCode?.message}
            action={
              <button type="button" className={`${linkClass} text-label`} onClick={removeReferral}>
                Remove
              </button>
            }
          >
            <Input autoComplete="off" spellCheck={false} {...form.register('referralCode')} />
          </Field>
        ) : (
          <Button variant="link" size="sm" icon={TicketPercent} className="self-start" onClick={() => setShowReferral(true)}>
            Have a referral code?
          </Button>
        )}
        <p className="text-label text-fg-muted">
          By creating an account you agree to the{' '}
          <a className={linkClass} href={websiteLink('/terms')} target="_blank" rel="noopener noreferrer">
            Terms
          </a>{' '}
          and{' '}
          <a className={linkClass} href={websiteLink('/privacy')} target="_blank" rel="noopener noreferrer">
            Privacy Policy
          </a>
          .
        </p>
        <SubmitButton pending={pending} wait={wait} label="Creating your account">
          Create account
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
