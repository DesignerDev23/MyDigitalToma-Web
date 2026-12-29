import type { Session } from '@mdt/api';
import { Badge, Button, Card, EmptyState, formatDate, IconTile } from '@mdt/ui';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { useState } from 'react';
import { useAction, useSetCached, useTimeZone } from '../../api/actions';
import { useApi } from '../../api/context';
import { useEndpoint } from '../../api/hooks';
import { Confirm, ListLoading, Panel, useConfirm, useNow } from '../../components/kit';
import { QueryState } from '../../components/states';
import { formatDateTime, plural } from '../../lib/labels';
import { useSession } from '../../session/session-provider';
import { timeAgo } from '../../shell/notifications';
import { AccountLayout, SignOutEverywhere } from './account-layout';

const browsers: Array<[RegExp, string]> = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser/, 'Samsung Internet'],
  [/Firefox\/|FxiOS/, 'Firefox'],
  [/Chrome\/|CriOS/, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const systems: Array<[RegExp, string]> = [
  [/Windows/, 'Windows'],
  [/Android/, 'Android'],
  [/iPhone|iPad|iPod/, 'iOS'],
  [/CrOS/, 'ChromeOS'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux'],
];

function describeDevice(agent: string | null) {
  const ua = agent ?? '';
  const browser = browsers.find(([re]) => re.test(ua))?.[1];
  const os = systems.find(([re]) => re.test(ua))?.[1];
  const label = browser && os ? `${browser} on ${os}` : (browser ?? os ?? 'Unknown device');
  const icon = /iPad|Tablet/.test(ua) ? Tablet : /Mobi|iPhone|Android/.test(ua) ? Smartphone : Monitor;
  return { label, icon };
}

const lastActive = (s: Session) => s.last_used_at ?? s.created_at;

export default function SessionsPage() {
  const api = useApi();
  const { logout } = useSession();
  const timeZone = useTimeZone();
  const now = useNow();
  const setCached = useSetCached();
  const sessions = useEndpoint('sessions');
  const confirm = useConfirm<Session>();
  const [leaving, setLeaving] = useState(false);
  const revoke = useAction('revokeSession', { inline: true, success: 'Device signed out' });
  const currentId = api.client.sessionId;
  const isCurrent = (s: Session) => !!currentId && s.id === currentId;

  const signOut = async (s: Session) => {
    const current = isCurrent(s);
    const result = await revoke.run({ id: s.id });
    if (!result) return result;
    if (current) {
      setLeaving(true);
      await logout();
    } else {
      setCached('sessions', (list) => list.filter((x) => x.id !== s.id));
      void sessions.refetch();
    }
    return result;
  };

  return (
    <AccountLayout title="Sessions" description="Devices that are signed in to your account.">
      <QueryState query={sessions} skeleton={<ListLoading rows={3} label="Loading sessions" />}>
        {(list) => {
          const active = list
            .filter((s) => s.revoked_at == null && new Date(s.expires_at).getTime() > now)
            .sort((a, b) => Number(isCurrent(b)) - Number(isCurrent(a)) || Date.parse(lastActive(b)) - Date.parse(lastActive(a)));
          if (!active.length) {
            return (
              <Card>
                <EmptyState title="No active sessions" description="We could not find any signed-in devices." onRetry={() => void sessions.refetch()} retrying={sessions.isFetching} />
              </Card>
            );
          }
          return (
            <Panel title="Active sessions" description={`${plural(active.length, 'device')} signed in.`}>
              <ul className="divide-y">
                {active.map((s) => {
                  const device = describeDevice(s.user_agent);
                  const current = isCurrent(s);
                  return (
                    <li key={s.id} className="py-row flex flex-wrap items-start gap-x-4 gap-y-3">
                      <IconTile icon={device.icon} active={current} />
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="flex flex-wrap items-center gap-2 font-medium text-fg">
                          {device.label}
                          {current && <Badge tone="positive">This device</Badge>}
                        </p>
                        <p className="text-label text-fg-soft">
                          Last active{' '}
                          <time dateTime={lastActive(s)} title={formatDateTime(lastActive(s), timeZone)}>
                            {timeAgo(lastActive(s), now).toLowerCase()}
                          </time>
                          {s.ip && <span className="tabular"> · {s.ip}</span>}
                        </p>
                        <p className="text-label text-fg-muted">
                          Signed in {formatDate(s.created_at, timeZone)} · Expires {formatDate(s.expires_at, timeZone)}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={current ? 'Sign out of this device' : `Sign out ${device.label}`}
                        onClick={() => {
                          revoke.reset();
                          confirm.ask(s);
                        }}
                      >
                        Sign out
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        }}
      </QueryState>
      <Panel title="Sign out everywhere" description="Ends every session on your account, including this one.">
        <SignOutEverywhere />
      </Panel>
      <Confirm
        state={confirm}
        confirmLabel="Sign out"
        title={(s) => (isCurrent(s) ? 'Sign out of this device?' : `Sign out ${describeDevice(s.user_agent).label}?`)}
        description={(s) => (isCurrent(s) ? 'You will be signed out here and need to sign in again.' : 'That device will need to sign in again.')}
        onConfirm={signOut}
        pending={revoke.pending || leaving}
        error={revoke.message}
      />
    </AccountLayout>
  );
}
