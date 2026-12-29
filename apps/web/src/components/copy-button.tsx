'use client';

import { useEffect, useState } from 'react';
import { buttonClass } from './button-class';

export function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const t = window.setTimeout(() => setState('idle'), 3000);
    return () => window.clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setState('copied');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className={buttonClass('secondary')} onClick={() => void copy()}>
        {state === 'copied' ? 'Copied' : 'Copy email'}
      </button>
      <span role="status" className="text-label text-fg-soft">
        {state === 'copied' ? 'Email address copied.' : state === 'failed' ? 'Copying failed. Select the address above.' : ''}
      </span>
    </div>
  );
}
