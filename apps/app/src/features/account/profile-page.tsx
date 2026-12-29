import { Badge, Button, EmptyState, ListSkeleton, SkeletonBlock } from '@mdt/ui';
import { Building2, UserRound } from 'lucide-react';
import { Link } from 'react-router';
import { useEndpoint } from '../../api/hooks';
import { Fact, Panel, TextLink } from '../../components/kit';
import { QueryState } from '../../components/states';
import { config } from '../../config';
import { roleLabels } from '../../permissions/permissions';
import { useSession } from '../../session/session-provider';
import { AccountLayout, AccountSkeleton } from './account-layout';

export default function ProfilePage() {
  const me = useEndpoint('me', {}, { staleTime: 5 * 60_000 });
  const workspaces = useEndpoint('organizations', {}, { staleTime: 5 * 60_000 });
  const current = useSession().workspace?.id;
  const support = config.supportEmail;

  return (
    <AccountLayout title="Profile" description="Your account details and the workspaces you belong to.">
      <QueryState query={me} skeleton={<AccountSkeleton label="Loading profile" />}>
        {(user) => (
          <Panel title="Your details" icon={UserRound}>
            <dl className="grid gap-5 sm:grid-cols-2">
              <Fact label="Name">{user.fullName}</Fact>
              <Fact label="Email address">
                <span className="break-all">{user.email}</span>
              </Fact>
              <Fact label="Email verification">
                <Badge tone={user.emailVerified ? 'positive' : 'warning'}>{user.emailVerified ? 'Verified' : 'Not verified'}</Badge>
              </Fact>
              <Fact label="Two-factor authentication">
                <Badge tone={user.totpEnabled ? 'positive' : 'pending'}>{user.totpEnabled ? 'On' : 'Off'}</Badge>
              </Fact>
            </dl>
            <div className="mt-5 flex flex-col gap-2 border-t pt-4">
              <p className="text-label text-fg-soft">
                Your name and email address cannot be edited here.
                {support && (
                  <>
                    {' '}
                    To change them, contact{' '}
                    <a href={`mailto:${support}`} className="font-medium break-all text-accent-text hover:underline">
                      {support}
                    </a>
                    .
                  </>
                )}
              </p>
              <TextLink to="/account/security" className="self-start">
                {user.totpEnabled ? 'Manage security' : 'Set up two-factor authentication'}
              </TextLink>
            </div>
          </Panel>
        )}
      </QueryState>

      <Panel title="Workspaces" icon={Building2} action={<TextLink to="/workspaces">Switch workspace</TextLink>}>
        <QueryState
          query={workspaces}
          compact
          skeleton={
            <SkeletonBlock label="Loading workspaces">
              <ListSkeleton rows={2} />
            </SkeletonBlock>
          }
        >
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                compact
                icon={Building2}
                title="No workspaces yet"
                description="Create a workspace to start monitoring."
                action={
                  <Button asChild variant="secondary">
                    <Link to="/workspaces">Go to workspaces</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y">
                {list.map((w) => (
                  <li key={w.id} className="py-row flex flex-wrap items-center justify-between gap-3">
                    <p className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-fg">
                      <span className="break-words">{w.name}</span>
                      {w.id === current && <Badge tone="info">Current</Badge>}
                      {w.status === 'suspended' && <Badge tone="negative">Suspended</Badge>}
                    </p>
                    <Badge>{roleLabels[w.role]}</Badge>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryState>
      </Panel>
    </AccountLayout>
  );
}
