import type { CollectionRun } from '@mdt/api';
import { Button, ConfirmDialog, useToast, type ButtonVariant } from '@mdt/ui';
import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { mentionReads, useAction, useCredits, useInvalidate, useSetCached } from '../../api/actions';
import { useApi } from '../../api/context';
import { useEndpoint } from '../../api/hooks';
import { isActiveRun, plural } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';

export const COOLDOWN_MS = 30 * 60_000;

export function useCollectionRuns() {
  return useEndpoint('collectionRuns', {}, { refetchInterval: (q) => (q.state.data?.some((r) => isActiveRun(r.status)) ? 3000 : false) });
}

/** Refreshes mention data once a run that was in progress finishes. */
export function useRunCompletion(run: Pick<CollectionRun, 'id' | 'status' | 'mentions_saved'> | null | undefined) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const previous = useRef<{ id: string; status: string } | null>(null);
  const id = run?.id;
  const status = run?.status;
  const saved = run?.mentions_saved ?? 0;
  useEffect(() => {
    if (!id || !status) return;
    const before = previous.current;
    previous.current = { id, status };
    if (before?.id !== id || !isActiveRun(before.status) || isActiveRun(status)) return;
    void invalidate(...mentionReads, 'collectionRuns', 'alertEvents', 'notifications', 'sources');
    if (status === 'completed') toast.success('Search finished', saved ? `${plural(saved, 'new mention')} saved.` : 'No new mentions were found.');
    else toast.error('The search did not finish', 'Open the collection run for details.');
  }, [id, status, saved, invalidate, toast]);
}

/** Follows one run over the event stream, with polling as the fallback. */
export function useCollectionRun(id: string) {
  const api = useApi();
  const setCached = useSetCached();
  const [streaming, setStreaming] = useState(false);
  const query = useEndpoint('collectionRun', { id }, { refetchInterval: (q) => (isActiveRun(q.state.data?.status) ? (streaming ? 5000 : 2500) : false) });
  const active = isActiveRun(query.data?.status);
  const { refetch } = query;
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    api
      .watchCollection(
        id,
        (run) => {
          if (controller.signal.aborted) return;
          setStreaming(true);
          if (isActiveRun(run.status)) setCached('collectionRun', (old) => ({ ...old, ...run }), { id });
          else void refetch();
        },
        controller.signal,
      )
      .catch(() => undefined)
      .finally(() => !controller.signal.aborted && setStreaming(false));
    return () => controller.abort();
  }, [active, api, id, refetch, setCached]);
  useRunCompletion(query.data);
  return query;
}

export function CollectButton({ variant = 'primary', follow = true, label = 'Search for mentions' }: { variant?: ButtonVariant; follow?: boolean; label?: string }) {
  const can = useCan();
  const paused = useMonitoringPaused();
  const navigate = useNavigate();
  const toast = useToast();
  const allowed = can('collection.run');
  const keywords = useEndpoint('keywords', {}, { enabled: allowed });
  const runs = useEndpoint('collectionRuns', {}, { enabled: allowed });
  const credits = useCredits('monthly_mentions');
  const [confirm, setConfirm] = useState(false);
  const start = useAction('startCollection', {
    invalidates: ['collectionRuns', 'dashboard'],
    failure: 'Could not start the search',
    onSuccess: (run) => {
      setConfirm(false);
      if (follow) void navigate(`/collection/${run.id}`);
      else toast.show({ title: 'Search started', description: 'New mentions will appear as they are found.', tone: 'info', action: { label: 'View progress', onClick: () => void navigate(`/collection/${run.id}`) } });
    },
  });
  if (!allowed) return null;

  const latest = runs.data?.[0];
  const running = runs.data?.find((r) => isActiveRun(r.status));
  const noKeywords = !!keywords.data && !keywords.data.some((k) => k.kind === 'include');
  const blocked = paused ? 'Monitoring is paused' : credits.exhausted ? 'Your monthly mention limit is used up' : undefined;

  const begin = () => {
    if (running) return void navigate(`/collection/${running.id}`);
    if (noKeywords) {
      toast.show({ title: 'Add a word to track first', description: 'Searches need at least one tracked keyword.', tone: 'warning', action: { label: 'Add keyword', onClick: () => void navigate('/settings/keywords') } });
      return;
    }
    if (latest && latest.status === 'completed' && Date.now() - Date.parse(latest.finished_at ?? latest.created_at) < COOLDOWN_MS) return setConfirm(true);
    void start.run();
  };

  return (
    <>
      <Button variant={variant} icon={Search} onClick={begin} loading={start.pending && !confirm} loadingLabel="Starting" disabled={!!blocked} title={blocked}>
        {running ? 'View search in progress' : label}
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Search again so soon?"
        description="The last search finished less than 30 minutes ago. Results are cached for 30 minutes, so another search may not find anything new."
        confirmLabel="Search anyway"
        loading={start.pending}
        error={start.message}
        onConfirm={() => void start.run()}
      />
    </>
  );
}

export const triggerLabel = (trigger: string) => (trigger === 'manual' ? 'Started by your team' : trigger === 'schedule' ? 'Scheduled search' : 'Search');

export function runDuration(run: Pick<CollectionRun, 'started_at' | 'finished_at'>) {
  if (!run.started_at || !run.finished_at) return null;
  const seconds = Math.max(0, Math.round((Date.parse(run.finished_at) - Date.parse(run.started_at)) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
