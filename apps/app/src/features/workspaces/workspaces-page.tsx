import { zodResolver } from '@hookform/resolvers/zod';
import { rules } from '@mdt/api';
import { Badge, Banner, Button, Card, EmptyState, Field, Input, Logo, ThemeToggle, useToast } from '@mdt/ui';
import { ArrowRight, LogOut, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { useApi } from '../../api/context';
import { useTitle } from '../../components/states';
import { config } from '../../config';
import { useSubmit, FormError } from '../auth/auth-layout';
import { roleLabels } from '../../permissions/permissions';
import { useSession } from '../../session/session-provider';

const schema = z.object({ name: rules.name('Workspace name') });

export default function WorkspacesPage() {
  useTitle('Workspaces');
  const api = useApi();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { workspaces, workspace, selectWorkspace, refreshWorkspaces, logout, user, workspaceLoss: reason } = useSession();
  const [creating, setCreating] = useState(params.get('new') === '1' || workspaces.length === 0);
  const form = useForm<{ name: string }>({ resolver: zodResolver(schema), defaultValues: { name: '' } });
  const { pending, error, run, wait } = useSubmit();

  const open = (id: string) => {
    selectWorkspace(id);
    void navigate('/', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Button variant="ghost" icon={LogOut} onClick={() => void logout()}>
            Sign out
          </Button>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-2xl px-5 pt-8 pb-16">
        <p className="eyebrow mb-2">{user?.email}</p>
        <h1 className="text-title">Choose a workspace</h1>
        <div className="mt-6 flex flex-col gap-5">
          {reason === 'suspended' && <Banner tone="warning" title="That workspace is suspended">Pick another workspace or write to {config.supportEmail}.</Banner>}
          {reason === 'missing' && <Banner tone="warning" title="You no longer have access to that workspace">Pick another workspace to continue.</Banner>}
          {workspaces.length === 0 ? (
            <EmptyState title="No workspace yet" description="Create one to start monitoring a brand." />
          ) : (
            <ul className="flex flex-col gap-3">
              {workspaces.map((w) => {
                const suspended = w.status !== 'active';
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      disabled={suspended}
                      onClick={() => open(w.id)}
                      className="depth-card flex w-full items-center gap-4 rounded-lg p-4 text-left transition-colors enabled:hover:border-accent disabled:opacity-70"
                    >
                      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-md bg-tint font-display text-card-title text-accent-text">
                        {w.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-fg">{w.name}</span>
                        <span className="text-label text-fg-muted">{roleLabels[w.role]}</span>
                      </span>
                      {suspended ? <Badge tone="warning">Suspended</Badge> : w.id === workspace?.id ? <Badge tone="info">Current</Badge> : <ArrowRight aria-hidden size={18} strokeWidth={1.75} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {creating ? (
            <Card>
              <h2 className="text-card-title">New workspace</h2>
              <p className="mt-1 text-label text-fg-muted">Each workspace has its own mentions, team and plan, and starts with its own trial.</p>
              <form
                noValidate
                className="mt-5 flex flex-col gap-4"
                onSubmit={form.handleSubmit(({ name }) =>
                  run(async () => {
                    const { organizationId } = await api.call('createOrganization', { body: { name } });
                    await refreshWorkspaces();
                    toast.success('Workspace created', name);
                    open(organizationId);
                  }),
                )}
              >
                <FormError error={error} />
                <Field label="Workspace name" error={form.formState.errors.name?.message}>
                  <Input autoFocus={params.get('new') === '1'} {...form.register('name')} />
                </Field>
                <Button type="submit" className="self-start" loading={pending} loadingLabel="Creating" disabled={wait > 0}>
                  Create workspace
                </Button>
              </form>
            </Card>
          ) : (
            <Button variant="secondary" icon={Plus} className="self-start" onClick={() => setCreating(true)}>
              Create another workspace
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
