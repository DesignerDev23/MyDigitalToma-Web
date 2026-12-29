import { Button, IconButton } from '@mdt/ui';
import { X } from 'lucide-react';
import { Dialog as RDialog } from 'radix-ui';
import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';

const steps = [
  { target: 'nav', title: 'Find your way around', body: 'Pages are grouped by what you do: monitor, understand, report and set up.' },
  { target: 'workspace', title: 'Switch workspaces', body: 'Each brand or client lives in its own workspace. Switch or add one here.' },
  { target: 'search', title: 'Search mentions', body: 'Look for any word across the mentions on record. Ctrl or Cmd + K jumps anywhere.' },
  { target: 'notifications', title: 'Stay in the loop', body: 'Alerts, finished reports and billing updates arrive here.' },
  { target: 'account', title: 'Your account', body: 'Manage security, sessions, privacy and how the app looks.' },
];

function visibleTarget(name: string): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length > 0) ?? null;
}

export function ProductTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = steps[index]!;

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => setRect(visibleTarget(step.target)?.getBoundingClientRect() ?? null);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, step.target]);

  const width = Math.min(340, window.innerWidth - 32);
  let style: CSSProperties = { width, left: '50%', top: '50%', transform: 'translate(-50%, -50%)' };
  if (rect) {
    const below = rect.bottom + 220 < window.innerHeight;
    if (rect.height > window.innerHeight / 2) {
      style = { width, left: rect.right + 16, top: 120 };
    } else {
      const left = Math.max(16, Math.min(rect.left, window.innerWidth - width - 16));
      style = below ? { width, left, top: rect.bottom + 16 } : { width, left, bottom: window.innerHeight - rect.top + 16 };
    }
  }
  const last = index === steps.length - 1;

  return (
    <RDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <RDialog.Portal>
        <RDialog.Overlay className={rect ? 'fixed inset-0 z-overlay' : 'fixed inset-0 z-overlay bg-overlay'} />
        {rect && (
          <div aria-hidden="true" className="tour-spotlight pointer-events-none fixed z-overlay rounded-md" style={{ left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 }} />
        )}
        <RDialog.Content
          className="depth-modal fixed z-floating flex flex-col gap-3 rounded-lg p-5 outline-none"
          style={style}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            document.getElementById('main')?.focus({ preventScroll: true });
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="eyebrow tabular">
              {index + 1} of {steps.length}
            </p>
            <RDialog.Close asChild>
              <IconButton icon={X} label="Skip tour" size="sm" className="-mt-2 -mr-2" />
            </RDialog.Close>
          </div>
          <RDialog.Title className="text-card-title">{step.title}</RDialog.Title>
          <RDialog.Description className="text-fg-soft">{step.body}</RDialog.Description>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={index === 0 ? onClose : () => setIndex(index - 1)}>
              {index === 0 ? 'Skip' : 'Back'}
            </Button>
            <Button size="sm" onClick={last ? onClose : () => setIndex(index + 1)}>
              {last ? 'Done' : 'Next'}
            </Button>
          </div>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}
