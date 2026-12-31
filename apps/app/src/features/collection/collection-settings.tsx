import type { CollectionScheduleMode, CollectionSettings } from '@mdt/api';
import { Banner, Button, Field, Select, Switch } from '@mdt/ui';
import { CalendarClock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAction, useSetCached, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Panel } from '../../components/kit';
import { QueryState } from '../../components/states';
import { formatDateTime, frequencyLabel } from '../../lib/labels';
import { useCan } from '../../permissions/gate';

const INTERVALS = [60, 180, 360, 720, 1440, 2880, 4320, 10080];

function intervalOptions(planMinutes: number) {
  const values = [...new Set([planMinutes, ...INTERVALS.filter((minutes) => minutes > planMinutes)])].sort((a, b) => a - b);
  return values.map((minutes) => ({ value: String(minutes), label: frequencyLabel(minutes).replace(/^about /, '') }));
}

function scheduleSummary(settings: CollectionSettings) {
  if (!settings.enabled) return 'Automatic search is off. You can still search yourself.';
  if (settings.scheduleMode === 'daily') return `Searches run once a day at ${settings.dailyTime ?? '09:00'} (${settings.timezone}).`;
  const minutes = settings.effectiveIntervalMinutes ?? settings.planFrequencyMinutes;
  return `Searches run ${frequencyLabel(minutes)}.`;
}

export function CollectionSettingsCard() {
  const settings = useEndpoint('collectionSettings');
  const edit = useCan()('org.update');
  const tz = useTimeZone();
  const setCached = useSetCached();
  const save = useAction('updateCollectionSettings', {
    invalidates: ['collectionSettings'],
    success: (next) => (next.enabled ? 'Search schedule saved' : 'Automatic search turned off'),
    onSuccess: (next) => setCached('collectionSettings', () => next),
  });

  return (
    <Panel title="Search schedule" icon={CalendarClock} description="Choose whether MyDigitalToma searches on its own, and how often.">
      <QueryState query={settings} compact skeleton={<p className="text-label text-fg-muted">Loading search schedule</p>}>
        {(current) => <SettingsForm settings={current} edit={edit} timezone={tz} pending={save.pending} error={save.message} onSave={(body) => void save.run({ body })} />}
      </QueryState>
    </Panel>
  );
}

function SettingsForm({
  settings,
  edit,
  timezone,
  pending,
  error,
  onSave,
}: {
  settings: CollectionSettings;
  edit: boolean;
  timezone: string;
  pending: boolean;
  error?: string | null;
  onSave: (body: { enabled?: boolean; scheduleMode?: CollectionScheduleMode; intervalMinutes?: number; dailyTime?: string }) => void;
}) {
  const [mode, setMode] = useState<CollectionScheduleMode>(settings.scheduleMode);
  const [interval, setInterval] = useState(String(settings.intervalMinutes ?? settings.planFrequencyMinutes));
  const [dailyTime, setDailyTime] = useState(settings.dailyTime ?? '09:00');

  useEffect(() => {
    setMode(settings.scheduleMode);
    setInterval(String(settings.intervalMinutes ?? settings.planFrequencyMinutes));
    setDailyTime(settings.dailyTime ?? '09:00');
  }, [settings]);

  const dirty =
    mode !== settings.scheduleMode ||
    (mode === 'interval' && Number(interval) !== (settings.intervalMinutes ?? settings.planFrequencyMinutes)) ||
    (mode === 'daily' && dailyTime !== (settings.dailyTime ?? '09:00'));

  return (
    <div className="flex flex-col gap-4">
      {!settings.platformEnabled && (
        <Banner tone="warning" title="Automatic search is paused">
          Automatic searches are paused across MyDigitalToma for now. Your schedule is kept, and you can still search yourself.
        </Banner>
      )}
      {edit ? (
        <Switch
          label="Search automatically"
          description={scheduleSummary(settings)}
          checked={settings.enabled}
          loading={pending}
          onCheckedChange={(enabled) => onSave({ enabled })}
        />
      ) : (
        <p className="text-body text-fg">{scheduleSummary(settings)}</p>
      )}
      {settings.enabled && settings.nextRunAt && (
        <p className="text-label text-fg-muted">Next automatic search: {formatDateTime(settings.nextRunAt, timezone)}</p>
      )}
      {edit && settings.enabled && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="How often">
            <Select
              label="How often"
              value={mode}
              onValueChange={(value) => setMode(value as CollectionScheduleMode)}
              options={[
                { value: 'plan', label: `Plan schedule (${frequencyLabel(settings.planFrequencyMinutes).replace(/^about /, '')})` },
                { value: 'interval', label: 'Custom interval' },
                { value: 'daily', label: 'Once a day' },
              ]}
            />
          </Field>
          {mode === 'interval' && (
            <Field label="Interval" hint={`Your plan allows searches ${frequencyLabel(settings.planFrequencyMinutes)}.`}>
              <Select label="Interval" value={interval} onValueChange={setInterval} options={intervalOptions(settings.planFrequencyMinutes)} />
            </Field>
          )}
          {mode === 'daily' && (
            <Field label="Time" hint={`Uses the workspace timezone, ${settings.timezone}.`}>
              <input
                type="time"
                value={dailyTime}
                onChange={(event) => setDailyTime(event.target.value)}
                className="h-control w-full rounded-md border border-border-strong bg-card px-3 text-body text-fg"
              />
            </Field>
          )}
          {dirty && (
            <div className="sm:col-span-2">
              <Button
                loading={pending}
                onClick={() =>
                  onSave({
                    scheduleMode: mode,
                    ...(mode === 'interval' ? { intervalMinutes: Number(interval) } : {}),
                    ...(mode === 'daily' ? { dailyTime } : {}),
                  })
                }
              >
                Save schedule
              </Button>
              {error && <Banner tone="error" title="Could not save the schedule">{error}</Banner>}
            </div>
          )}
        </div>
      )}
      {!edit && <p className="text-label text-fg-muted">Only workspace owners and admins can change the search schedule.</p>}
    </div>
  );
}
