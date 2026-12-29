import type { Competitor, EndpointName } from '@mdt/api';
import { Button, Dialog, Switch } from '@mdt/ui';
import { RefreshCw } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useAction, useInvalidate, useSetCached } from '../../api/actions';
import { Confirm, LockedFeature, useConfirm, useNow } from '../../components/kit';
import { useCan, useMonitoringPaused } from '../../permissions/gate';
import { CompetitorForm } from './competitor-form';

const COOLDOWN_MS = 30 * 60_000;
const STORE_KEY = 'mdt-competitor-queued';
const refreshAfterCollect: EndpointName[] = ['competitors', 'comparison', 'competitorMentions', 'usage'];

function readQueued(): Record<string, number> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '{}') as Record<string, unknown>;
    const now = Date.now();
    return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && now - entry[1] < COOLDOWN_MS));
  } catch {
    return {};
  }
}

let queued = readQueued();
const listeners = new Set<() => void>();

function markQueued(id: string) {
  queued = { ...queued, [id]: Date.now() };
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(queued));
  } catch {
    // The cooldown still holds for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function cooldownLeft(lastCollected: string | null, queuedAt: number | undefined, now: number) {
  const collected = lastCollected ? Date.parse(lastCollected) : 0;
  const start = Math.max(Number.isNaN(collected) ? 0 : collected, queuedAt ?? 0);
  return start ? Math.min(COOLDOWN_MS, Math.max(0, start + COOLDOWN_MS - now)) : 0;
}

function formatWait(ms: number) {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function CompetitorsLocked() {
  return <LockedFeature title="Competitor tracking is not in your plan" description="Compare your brand with competitors on the Growth plan, or add competitor add-ons to your current plan." />;
}

export const allowanceNote = 'Competitor mentions count towards your monthly mention allowance.';

export function CollectButton({ competitor }: { competitor: Competitor }) {
  const allowed = useCan()('collection.run');
  const paused = useMonitoringPaused();
  const refresh = useInvalidate();
  const queuedAt = useSyncExternalStore(subscribe, () => queued[competitor.id]);
  const now = useNow(1000);
  const collect = useAction('collectCompetitor', {
    success: `Search for ${competitor.name} queued`,
    failure: 'Could not start the search',
    onSuccess: (_data, args) => {
      markQueued(args.id ?? competitor.id);
      window.setTimeout(() => void refresh(...refreshAfterCollect), 20_000);
      window.setTimeout(() => void refresh(...refreshAfterCollect), 75_000);
    },
  });
  if (!allowed) return null;
  const left = cooldownLeft(competitor.last_collected_at, queuedAt, Math.max(now, queuedAt ?? 0));
  const waiting = left > 0;
  return (
    <Button
      variant="soft"
      size="sm"
      icon={RefreshCw}
      loading={collect.pending}
      loadingLabel="Queuing"
      disabled={paused || waiting || !competitor.enabled}
      title={!competitor.enabled ? 'Turn this competitor on to search for mentions.' : waiting ? 'Each competitor can be searched once every 30 minutes.' : allowanceNote}
      aria-label={waiting ? `Search for ${competitor.name} available in ${Math.ceil(left / 60_000)} minutes` : `Search for ${competitor.name} mentions`}
      onClick={() => void collect.run({ id: competitor.id })}
    >
      {waiting ? <span className="tabular">Again in {formatWait(left)}</span> : 'Collect now'}
    </Button>
  );
}

export function EnableSwitch({ competitor, full }: { competitor: Competitor; full: boolean }) {
  const paused = useMonitoringPaused();
  const setCached = useSetCached();
  const toggle = useAction('updateCompetitor', {
    invalidates: ['competitors', 'comparison'],
    success: (c) => (c.enabled ? `${c.name} is on` : `${c.name} is off`),
    onSuccess: (c) => setCached('competitors', (old) => ({ ...old, competitors: old.competitors.map((x) => (x.id === c.id ? { ...x, ...c } : x)) })),
  });
  const blocked = !competitor.enabled && full;
  return (
    <span title={blocked ? 'All competitor slots are in use.' : undefined} className="inline-flex">
      <Switch hideLabel label={`Track ${competitor.name}`} checked={competitor.enabled} loading={toggle.pending} disabled={paused || blocked} onCheckedChange={(enabled) => void toggle.run({ id: competitor.id, body: { enabled } })} />
    </span>
  );
}

/** Create, edit and delete dialogs shared by the list and detail pages. */
export function useCompetitorDialogs(onDeleted?: () => void) {
  const [editing, setEditing] = useState<Competitor | 'new' | null>(null);
  const confirm = useConfirm<Competitor>();
  const remove = useAction('deleteCompetitor', { invalidates: ['competitors', 'comparison'], success: 'Competitor deleted', inline: true, onSuccess: () => onDeleted?.() });
  const close = () => setEditing(null);
  const dialogs = (
    <>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && close()} title={editing === 'new' ? 'Add competitor' : 'Edit competitor'}>
        {editing && <CompetitorForm competitor={editing === 'new' ? undefined : editing} onDone={close} onCancel={close} />}
      </Dialog>
      <Confirm
        state={confirm}
        title={(c) => `Delete ${c.name}?`}
        description={() => 'This competitor will be removed from your workspace and comparison. This cannot be undone.'}
        onConfirm={(c) => remove.run({ id: c.id })}
        pending={remove.pending}
        error={remove.message}
      />
    </>
  );
  return {
    dialogs,
    add: () => setEditing('new'),
    edit: (c: Competitor) => setEditing(c),
    remove: (c: Competitor) => {
      remove.reset();
      confirm.ask(c);
    },
  };
}
