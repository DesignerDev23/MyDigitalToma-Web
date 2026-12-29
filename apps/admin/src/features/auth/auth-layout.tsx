import { BrandPattern, Icon, Logo, ThemeToggle } from '@mdt/ui';
import { useCooldown } from '@mdt/ui/app';
import { ShieldCheck } from 'lucide-react';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useTitle } from '../../components/states';
import { isCooldown } from '../../lib/errors';

export function AuthLayout({ title, description, children, footer }: { title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useTitle(title);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside data-theme="dark" data-surface="ink" className="brand-gradient relative isolate hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div aria-hidden="true" className="pattern-grid pattern-fade-corner absolute inset-0" />
        <BrandPattern pattern="ripples" fade="left" />
        <Logo className="relative h-8 self-start" />
        <div className="relative max-w-md">
          <p className="eyebrow mb-4 flex items-center gap-2">
            <span className="signal-dot" data-live="true" /> Staff console
          </p>
          <p className="font-display text-display font-semibold tracking-tight text-fg">Run the platform.</p>
          <p className="mt-5 text-lead text-fg-muted">Workspaces, billing, monitoring and the health of MyDigitalToma in one place.</p>
        </div>
        <p className="relative flex items-center gap-2 text-label text-fg-muted">
          <Icon icon={ShieldCheck} size={16} /> Staff access requires two-factor sign-in and is recorded.
        </p>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Logo className="lg:invisible" />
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
      </div>
    </div>
  );
}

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
