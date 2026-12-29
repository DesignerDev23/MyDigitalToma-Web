import { isUuid, type Alert } from '@mdt/api';
import { Badge, Banner, Button, Card, cn, Dialog, Dropdown, EmptyState, IconButton, IconTile, ListSkeleton, SkeletonBlock, Switch, Timeline } from '@mdt/ui';
import { BellRing, Ellipsis, Mail, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAction, useSetCached, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Confirm, FilterSelect, ListLoading, Panel, TextLink, useConfirm } from '../../components/kit';
import { PageHeader, QueryState, useTitle } from '../../components/states';
import { formatDateTime, plural } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';
import { AlertForm } from './alert-form';
import { alertKinds, alertRule, type AlertKind } from './alert-kinds';

const firedMessage = (fired: number) => (fired === 0 ? 'Check complete. No new alerts fired.' : `${plural(fired, 'alert')} fired.`);

function AlertSwitch({ alert }: { alert: Alert }) {
  const setCached = useSetCached();
  const toggle = useAction('updateAlert', {
    invalidates: ['alerts'],
    success: (a) => `${a.name} is ${a.enabled ? 'on' : 'off'}`,
    onSuccess: (a) => setCached('alerts', (old) => old.map((x) => (x.id === a.id ? a : x))),
  });
  return <Switch hideLabel label={`${alert.name} enabled`} checked={alert.enabled} loading={toggle.pending} onCheckedChange={(enabled) => void toggle.run({ id: alert.id, body: { enabled } })} />;
}

function Events({ alerts, onCheck, checking }: { alerts: Alert[]; onCheck?: () => void; checking: boolean }) {
  const events = useEndpoint('alertEvents');
  const timeZone = useTimeZone();
  const [only, setOnly] = useState<string>();
  const [limit, setLimit] = useState(15);
  const byId = new Map(alerts.map((a) => [a.id, a]));
  const filter = only && byId.has(only) ? only : undefined;

  return (
    <Panel
      title="Recent events"
      description="The latest times your alerts fired."
      action={alerts.length > 1 ? <FilterSelect label="Filter events by alert" all="All alerts" value={filter} onChange={setOnly} options={alerts.map((a) => ({ value: a.id, label: a.name }))} className="w-full sm:w-52" /> : undefined}
    >
      <QueryState
        query={events}
        compact
        skeleton={
          <SkeletonBlock label="Loading events">
            <ListSkeleton rows={3} />
          </SkeletonBlock>
        }
      >
        {(list) => {
          const shown = filter ? list.filter((e) => e.alert_id === filter) : list;
          if (!shown.length) {
            return (
              <EmptyState
                compact
                icon={BellRing}
                title={filter ? 'No events for this alert' : 'No alerts have fired'}
                description="When an alert fires, it will appear here with a link to the mention behind it."
                action={
                  filter ? (
                    <Button variant="secondary" onClick={() => setOnly(undefined)}>
                      Show all events
                    </Button>
                  ) : onCheck && alerts.length ? (
                    <Button variant="secondary" icon={RefreshCw} onClick={onCheck} loading={checking}>
                      Check now
                    </Button>
                  ) : (
                    <Button asChild variant="secondary">
                      <Link to="/mentions">View mentions</Link>
                    </Button>
                  )
                }
              />
            );
          }
          return (
            <div className="flex flex-col gap-5">
              <Timeline
                items={shown.slice(0, limit).map((e) => {
                  const alert = byId.get(e.alert_id);
                  const spike = alert?.kind === 'negative_spike';
                  return {
                    id: e.id,
                    title: <span className="break-words">{e.title}</span>,
                    time: timeAgo(e.created_at),
                    dateTime: e.created_at,
                    tone: spike ? 'negative' : 'info',
                    icon: alert ? alertKinds[alert.kind].icon : BellRing,
                    description: (
                      <>
                        {e.body && <p className="break-words">{e.body}</p>}
                        <p className="mt-1 text-label text-fg-muted">
                          {alert ? `${alert.name} · ` : ''}
                          {formatDateTime(e.created_at, timeZone)}
                        </p>
                      </>
                    ),
                    action: isUuid(e.mention_id) ? <TextLink to={`/mentions/${e.mention_id}`}>Open mention</TextLink> : undefined,
                  };
                })}
              />
              {shown.length > limit && (
                <Button variant="secondary" size="sm" className="self-center" onClick={() => setLimit((l) => l + 20)}>
                  Show more events
                </Button>
              )}
            </div>
          );
        }}
      </QueryState>
    </Panel>
  );
}

export default function AlertsPage() {
  useTitle('Alerts');
  const write = useCan()('alerts.write');
  const alerts = useEndpoint('alerts');
  const [editing, setEditing] = useState<Alert | 'new' | null>(null);
  const [fired, setFired] = useState<number | null>(null);
  const confirm = useConfirm<Alert>();
  const remove = useAction('deleteAlert', { invalidates: ['alerts', 'alertEvents'], success: 'Alert deleted', inline: true });
  const evaluate = useAction('evaluateAlerts', {
    invalidates: ['alertEvents', 'notifications'],
    success: (r) => firedMessage(r.fired),
    failure: 'Could not check alerts',
    onSuccess: (r) => setFired(r.fired),
  });
  const check = () => {
    setFired(null);
    void evaluate.run();
  };
  const close = () => setEditing(null);

  return (
    <>
      <PageHeader
        eyebrow="Intelligence"
        title="Alerts"
        description="Hear about the mentions that matter as soon as they arrive."
        actions={
          write && (
            <>
              <Button variant="secondary" icon={RefreshCw} onClick={check} loading={evaluate.pending} loadingLabel="Checking" disabled={!alerts.data?.length}>
                Check now
              </Button>
              <Button icon={Plus} onClick={() => setEditing('new')}>
                New alert
              </Button>
            </>
          )
        }
      />
      {fired !== null && (
        <Banner tone={fired ? 'warning' : 'success'} className="mb-5" onDismiss={() => setFired(null)}>
          {firedMessage(fired)}
        </Banner>
      )}
      <QueryState query={alerts} skeleton={<ListLoading label="Loading alerts" />}>
        {(list) => (
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-6">
              <section aria-labelledby="your-alerts" className="flex flex-col gap-4">
                <h2 id="your-alerts" className="text-section">
                  Your alerts
                </h2>
                {list.length === 0 ? (
                  <Card>
                    <EmptyState
                      title="No alerts yet"
                      description={write ? 'Watch for a specific word or get warned when negative mentions spike.' : 'An owner, admin or analyst can create alerts for this workspace.'}
                      action={
                        write ? (
                          <Button icon={Plus} onClick={() => setEditing('new')}>
                            Create an alert
                          </Button>
                        ) : (
                          <Button asChild variant="secondary">
                            <Link to="/notifications">View notifications</Link>
                          </Button>
                        )
                      }
                    />
                  </Card>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {list.map((a) => (
                      <li key={a.id} className={cn('depth-card flex items-start gap-3 rounded-lg p-4 sm:gap-4 sm:p-5', !a.enabled && 'bg-subtle')}>
                        <IconTile icon={alertKinds[a.kind].icon} active={a.enabled} className="max-sm:hidden" />
                        <div className="min-w-0 flex-1">
                          <h3 className="font-medium break-words text-fg">{a.name}</h3>
                          <p className="mt-0.5 text-label break-words text-fg-soft">{alertRule(a)}</p>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            <Badge tone={a.kind === 'negative_spike' ? 'negative' : 'info'}>{alertKinds[a.kind].label}</Badge>
                            {a.email_enabled && <Badge icon={Mail}>Email</Badge>}
                            {a.in_app_enabled && <Badge icon={BellRing}>In-app</Badge>}
                            {!write && <Badge tone={a.enabled ? 'positive' : 'pending'}>{a.enabled ? 'On' : 'Off'}</Badge>}
                          </div>
                        </div>
                        {write && (
                          <div className="flex items-center gap-2">
                            <AlertSwitch alert={a} />
                            <Dropdown
                              trigger={<IconButton size="sm" icon={Ellipsis} label={`Actions for ${a.name}`} />}
                              items={[
                                { label: 'Edit', icon: Pencil, onSelect: () => setEditing(a) },
                                {
                                  label: 'Delete',
                                  icon: Trash2,
                                  danger: true,
                                  onSelect: () => {
                                    remove.reset();
                                    confirm.ask(a);
                                  },
                                },
                              ]}
                            />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <Panel title="How alerts work">
                <ul className="flex flex-col gap-4">
                  {(Object.keys(alertKinds) as AlertKind[]).map((k) => (
                    <li key={k} className="flex items-start gap-3">
                      <IconTile icon={alertKinds[k].icon} size="sm" />
                      <div>
                        <h3 className="font-medium text-fg">{alertKinds[k].label}</h3>
                        <p className="text-label text-fg-soft">{alertKinds[k].summary}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t pt-4 text-label text-fg-muted">Alerts are checked automatically every minute. Email alerts go to workspace owners and admins.</p>
              </Panel>
            </div>
            <Events alerts={list} onCheck={write ? check : undefined} checking={evaluate.pending} />
          </div>
        )}
      </QueryState>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && close()} title={editing === 'new' ? 'New alert' : 'Edit alert'} size="lg">
        {editing && <AlertForm alert={editing === 'new' ? undefined : editing} onDone={close} onCancel={close} />}
      </Dialog>
      <Confirm state={confirm} title={(a) => `Delete “${a.name}”?`} description={() => 'This alert and its event history will be deleted. This cannot be undone.'} onConfirm={(a) => remove.run({ id: a.id })} pending={remove.pending} error={remove.message} />
    </>
  );
}
