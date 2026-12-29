import { Banner, BrandPattern, Button, Field, Icon, isValidPassword, Logo, PasswordChecklist, PasswordInput, ThemeToggle, type InputProps, type Tone } from '@mdt/ui';
import { ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { config, websiteLink } from '../../config';
import { errorMessage, isCooldown } from '../../lib/errors';
import { useTitle } from '../../components/states';

export function AuthLayout({ title, description, children, footer }: { title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useTitle(title);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside data-theme="dark" data-surface="ink" className="brand-gradient relative isolate hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div aria-hidden="true" className="pattern-grid pattern-fade-corner absolute inset-0" />
        <BrandPattern pattern="ripples" fade="left" />
        <a href={websiteLink('/')} className="relative w-fit rounded-sm" aria-label="MyDigitalToma website">
          <Logo className="h-8" />
        </a>
        <div className="relative max-w-md">
          <p className="eyebrow mb-4 flex items-center gap-2">
            <span className="signal-dot" data-live="true" /> Media monitoring for Nigeria
          </p>
          <p className="font-display text-display font-semibold tracking-tight text-fg">Every mention, on record.</p>
          <p className="mt-5 text-lead text-fg-muted">Follow what news and social media say about your brand, in English, Hausa, Yoruba, Igbo and Nigerian Pidgin.</p>
        </div>
        <p className="relative flex items-center gap-2 text-label text-fg-muted">
          <Icon icon={ShieldCheck} size={16} /> Two-factor sign-in and role-based access are built in.
        </p>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <a href={websiteLink('/')} className="rounded-sm lg:invisible" aria-label="MyDigitalToma website">
            <Logo />
          </a>
          <ThemeToggle />
        </header>
        <main id="main" className="flex flex-1 items-start justify-center px-5 pt-6 pb-12 sm:items-center sm:px-8 sm:pt-0">
          <div className="w-full max-w-md">
            <span aria-hidden="true" className="signal-dot mb-5" />
            <h1 className="text-title">{title}</h1>
            {description && <p className="mt-2 text-fg-soft">{description}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 text-fg-soft">{footer}</div>}
          </div>
        </main>
        <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 px-5 pb-6 text-label text-fg-muted">
          <a className="hover:text-fg hover:underline" href={websiteLink('/privacy')}>
            Privacy
          </a>
          <a className="hover:text-fg hover:underline" href={websiteLink('/terms')}>
            Terms
          </a>
          <a className="hover:text-fg hover:underline" href={`mailto:${config.supportEmail}`}>
            Help
          </a>
        </footer>
      </div>
    </div>
  );
}

export const linkClass = 'rounded-sm font-medium text-accent-text underline-offset-4 hover:underline';

export function FormError({ error, action, tone = 'error' }: { error: unknown; action?: ReactNode; tone?: Tone }) {
  if (!error) return null;
  return (
    <Banner tone={tone} action={action}>
      {errorMessage(error)}
    </Banner>
  );
}

export function useCooldown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  const start = useCallback((ms: number) => {
    const t = Date.now();
    setNow(t);
    setUntil(t + ms);
  }, []);
  return { remaining: Math.max(0, Math.ceil((until - now) / 1000)), start };
}

/** Wraps a form submission: pending state, error capture and a pause after rate limits. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const busy = useRef(false);
  const cooldown = useCooldown();
  const { start } = cooldown;
  const run = useCallback(
    async (task: () => Promise<void>) => {
      if (busy.current) return;
      busy.current = true;
      setPending(true);
      setError(null);
      try {
        await task();
      } catch (err) {
        setError(err);
        if (isCooldown(err)) start(err.retryAfterMs ?? 60_000);
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [start],
  );
  return { pending, error, setError, run, wait: cooldown.remaining };
}

export function SubmitButton({ children, label, pending, wait }: { children: ReactNode; label?: string; pending: boolean; wait: number }) {
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending} loadingLabel={label} disabled={wait > 0}>
      {wait > 0 ? `Try again in ${wait}s` : children}
    </Button>
  );
}

export function NewPasswordField({ value, error, showErrors, label = 'Password', ...input }: { value: string; error?: string; showErrors?: boolean; label?: string } & Omit<InputProps, 'value'>) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <Field label={label} error={error}>
        <PasswordInput autoComplete="new-password" aria-describedby={id} {...input} />
      </Field>
      <PasswordChecklist id={id} value={value} showErrors={showErrors && !isValidPassword(value)} />
    </div>
  );
}

/** Takes a one-time token from the URL and removes it from the address bar. */
export function useOneTimeToken(): string | null {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => new URLSearchParams(location.search).get('token'));
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has('token')) return;
    params.delete('token');
    void navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
  }, [location.pathname, location.search, navigate]);
  return token;
}

export const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/');
