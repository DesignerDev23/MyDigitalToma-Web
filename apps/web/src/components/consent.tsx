'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { onConsentChange, onConsentSettingsOpen, openConsentSettings, readConsent, saveConsent, type ConsentChoice } from '../lib/consent';
import { buttonClass } from './button-class';

export function ConsentBanner() {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<ConsentChoice | null>(null);
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const saved = readConsent();
    setChoice(saved?.choice ?? null);
    if (!saved) setOpen(true);
    const offChange = onConsentChange((c) => setChoice(c?.choice ?? null));
    const offOpen = onConsentSettingsOpen(() => {
      opener.current = document.activeElement as HTMLElement | null;
      setOpen(true);
      requestAnimationFrame(() => panel.current?.focus());
    });
    return () => {
      offChange();
      offOpen();
    };
  }, []);

  const close = () => {
    setOpen(false);
    opener.current?.focus();
    opener.current = null;
  };
  const decide = (next: ConsentChoice) => {
    saveConsent(next);
    close();
  };

  if (!open) return null;
  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-labelledby="consent-title"
      onKeyDown={(e) => e.key === 'Escape' && choice && close()}
      className="rise-in depth-modal-glass fixed inset-x-3 bottom-3 z-overlay rounded-xl p-1.5 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-w-md"
    >
      <div className="rounded-lg bg-modal p-5">
        <h2 id="consent-title" className="flex items-center gap-2 text-card-title">
          <span className="signal-dot" aria-hidden="true" /> Cookie choices
        </h2>
        <p className="mt-2 text-body text-fg-soft">
          This site stores your theme and cookie choice. Optional analytics cookies stay off unless you accept them.{' '}
          <Link href="/cookies" className="link">
            Read the cookie notice
          </Link>
          .
        </p>
        {choice && (
          <p className="mt-2 text-label text-fg-muted">
            Current choice: optional cookies {choice === 'accepted' ? 'accepted' : 'rejected'}.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={buttonClass('secondary', false, 'flex-1')} onClick={() => decide('rejected')}>
            Reject optional
          </button>
          <button type="button" className={buttonClass('secondary', false, 'flex-1')} onClick={() => decide('accepted')}>
            Accept optional
          </button>
        </div>
        {choice && (
          <button type="button" className={buttonClass('ghost', false, 'mt-1 w-full')} onClick={close}>
            Close
          </button>
        )}
      </div>
    </section>
  );
}

export function ConsentSettingsButton({ className }: { className: string }) {
  return (
    <button type="button" className={className} onClick={openConsentSettings}>
      Cookie settings
    </button>
  );
}
