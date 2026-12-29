import { Banner, Button, formatNumber, Skeleton, SkeletonBlock } from '@mdt/ui';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { mentionReads, useAction, useSetCached } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Panel, Waiting } from '../../components/kit';
import { QueryState } from '../../components/states';
import { analysisLabel, plural } from '../../lib/labels';
import { mentionsLink } from '../../lib/mention-filters';
import { useCan } from '../../permissions/gate';

export function AnalysisPanel({ className }: { className?: string }) {
  const status = useEndpoint('analysisStatus', {}, { refetchInterval: (q) => (q.state.data?.pending ? 30_000 : false) });
  const setCached = useSetCached();
  const allowed = useCan()('analysis.run');
  const run = useAction('runAnalysis', {
    invalidates: mentionReads,
    failure: 'Analysis did not run',
    success: (r) => (r.processed ? `${plural(r.processed, 'mention')} analysed` : 'Nothing was waiting for analysis'),
    onSuccess: (r) => setCached('analysisStatus', () => ({ configured: r.configured, analysisModel: r.analysisModel, briefingModel: r.briefingModel, pending: r.pending, analyzed: r.analyzed, unanalysed: r.unanalysed })),
  });
  return (
    <Panel
      title="Analysis"
      icon={Sparkles}
      className={className}
      action={
        allowed &&
        status.data?.configured &&
        status.data.pending > 0 && (
          <Button size="sm" variant="secondary" loading={run.pending} loadingLabel="Analysing" onClick={() => void run.run()}>
            Analyse now
          </Button>
        )
      }
    >
      <QueryState
        query={status}
        compact
        skeleton={
          <SkeletonBlock label="Loading analysis">
            <Skeleton className="h-16" />
          </SkeletonBlock>
        }
      >
        {(s) => {
          if (!s.configured) return <Banner tone="neutral" title="AI analysis is unavailable">Mentions are still collected. Sentiment, topics and briefings will return when analysis is available.</Banner>;
          const total = s.analyzed + s.pending + s.unanalysed;
          const share = total ? Math.round((s.analyzed / total) * 100) : 0;
          return (
            <div className="flex flex-col gap-4">
              <div>
                <p className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="font-display text-section text-fg tabular">{share}%</span>
                  <span className="text-label text-fg-muted">of mentions analysed</span>
                </p>
                <div role="progressbar" aria-label="Mentions analysed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share} className="h-2.5 overflow-hidden rounded-full bg-track">
                  <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${share}%` }} />
                </div>
              </div>
              <ul className="grid grid-cols-3 gap-2">
                {(['analyzed', 'pending', 'unanalysed'] as const).map((k) => (
                  <li key={k}>
                    <Link to={mentionsLink({ analysisStatus: k })} className="flex h-full flex-col rounded-md bg-subtle p-2.5 hover:bg-tint">
                      <span className="font-semibold text-fg tabular">{formatNumber(s[k])}</span>
                      <span className="text-label text-fg-muted">{analysisLabel(k)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {run.pending ? <Waiting stages={['Reading waiting mentions…', 'Working out sentiment and topics…', 'Saving the results…']} /> : s.pending > 0 && <p className="text-label text-fg-muted">Waiting mentions are analysed automatically every minute. Analyse now handles up to 10 straight away.</p>}
            </div>
          );
        }}
      </QueryState>
    </Panel>
  );
}
