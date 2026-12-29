import type { ExportJob } from '@mdt/api';
import { Banner, Button, Dialog, SegmentedControl, useToast } from '@mdt/ui';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useAction, useCredits, useTimeZone } from '../../api/actions';
import { useApi } from '../../api/context';
import { useEndpoint } from '../../api/hooks';
import { Credits, Details, RunBadge, saveBlob, Waiting } from '../../components/kit';
import { errorMessage } from '../../lib/errors';
import { isActiveRun, plural } from '../../lib/labels';
import { filterKeys, filterLabel, type FilterKey, type MentionFilters } from '../../lib/mention-filters';
import { useMonitoringPaused } from '../../permissions/gate';

const carried: FilterKey[] = ['sentiment', 'source', 'q'];

export function ExportDialog({ open, onOpenChange, filters }: { open: boolean; onOpenChange: (open: boolean) => void; filters: MentionFilters }) {
  const api = useApi();
  const toast = useToast();
  const tz = useTimeZone();
  const paused = useMonitoringPaused();
  const credits = useCredits('exports');
  const [format, setFormat] = useState<'csv' | 'xlsx'>('csv');
  const [job, setJob] = useState<ExportJob | null>(null);
  const [downloading, setDownloading] = useState(false);
  const create = useAction('createExport', { invalidates: ['exports', 'usage'], inline: true, onSuccess: setJob });
  const poll = useEndpoint('exportJob', { id: job?.id }, { enabled: !!job && isActiveRun(job.status), refetchInterval: (q) => (q.state.data && !isActiveRun(q.state.data.status) ? false : 2500) });
  const current = poll.data ?? job;
  const active = filterKeys.filter((k) => filters[k] !== undefined);
  const kept = active.filter((k) => carried.includes(k));
  const dropped = active.filter((k) => !carried.includes(k));
  const blocked = paused || credits.locked || credits.exhausted;

  const close = (next: boolean) => {
    if (create.pending) return;
    onOpenChange(next);
    if (!next) {
      setJob(null);
      create.reset();
    }
  };
  const download = async (j: ExportJob) => {
    setDownloading(true);
    try {
      const file = await api.files.export(j.id, j.format);
      saveBlob(file.blob, file.filename);
      toast.success('Export downloaded');
    } catch (error) {
      toast.error('Could not download the export', errorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title="Export mentions"
      description="Download up to 5,000 mentions as a spreadsheet."
      error={create.message}
      footer={
        current ? (
          <>
            <Button variant="secondary" onClick={() => close(false)}>
              Done
            </Button>
            {current.status === 'completed' && (
              <Button icon={Download} loading={downloading} onClick={() => void download(current)}>
                Download
              </Button>
            )}
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => close(false)} disabled={create.pending}>
              Cancel
            </Button>
            <Button loading={create.pending} loadingLabel="Preparing" disabled={blocked} onClick={() => void create.run({ body: { format, sentiment: filters.sentiment, source: filters.source, q: filters.q } })}>
              Create export
            </Button>
          </>
        )
      }
    >
      {current ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <RunBadge status={current.status} />
            {current.row_count !== null && current.status === 'completed' && <span className="tabular">{plural(current.row_count, 'mention')} exported</span>}
          </div>
          {isActiveRun(current.status) && <Waiting stages={['Gathering mentions…', 'Building your file…']} />}
          {!!poll.error && <Banner tone="error">{errorMessage(poll.error)}</Banner>}
          {current.status === 'failed' && (
            <Banner tone="error" title="The export could not be created">
              Please try again.
              <Details text={current.error_message} />
            </Banner>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {paused && <Banner tone="warning">Exports are paused until your plan is renewed.</Banner>}
          <SegmentedControl
            label="File format"
            value={format}
            onValueChange={setFormat}
            options={[
              { value: 'csv', label: 'CSV' },
              { value: 'xlsx', label: 'Excel (XLSX)' },
            ]}
          />
          <p className="text-fg-soft">{kept.length ? `Includes mentions matching ${kept.map((k) => filterLabel(k, filters[k]!, tz)).join(', ')}.` : 'Includes all mentions.'}</p>
          {dropped.length > 0 && (
            <Banner tone="info" title="Some filters are not applied">
              Exports can only filter by sentiment, source and search text. Not applied: {dropped.map((k) => filterLabel(k, filters[k]!, tz)).join(', ')}.
            </Banner>
          )}
          <Credits metric="exports" label="Exports this month" />
          {create.pending && <Waiting stages={['Gathering mentions…', 'Building your file…']} />}
        </div>
      )}
    </Dialog>
  );
}
