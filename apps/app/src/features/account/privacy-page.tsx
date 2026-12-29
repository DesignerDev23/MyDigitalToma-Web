import { zodResolver } from '@hookform/resolvers/zod';
import { rules, type WorkspaceSummary } from '@mdt/api';
import { Banner, Button, Dialog, Field, Input, PasswordInput, Skeleton, SkeletonBlock } from '@mdt/ui';
import { Download, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useAction } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Panel, saveBlob } from '../../components/kit';
import { QueryState } from '../../components/states';
import { dayKey } from '../../lib/labels';
import { useSession } from '../../session/session-provider';
import { AccountLayout, useRetryWait, waitLabel } from './account-layout';

const deleteSchema = z.object({
  password: rules.password,
  confirm: z.string().refine((v): boolean => v === 'DELETE', 'Type DELETE in capital letters'),
});
type DeleteValues = z.infer<typeof deleteSchema>;

function OwnedWorkspaces({ owned }: { owned: WorkspaceSummary[] }) {
  if (!owned.length) return <p className="text-fg-soft">You do not own any workspaces.</p>;
  return (
    <div className="rounded-md bg-negative-surface p-4">
      <p className="font-semibold text-fg">{owned.length === 1 ? 'This workspace will be permanently deleted' : 'These workspaces will be permanently deleted'}</p>
      <ul className="mt-2 list-disc pl-5 text-fg-body">
        {owned.map((w) => (
          <li key={w.id} className="break-words">
            {w.name}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-label text-fg-soft">Billing for {owned.length === 1 ? 'it' : 'them'} will be cancelled, and everyone on the team will lose access.</p>
    </div>
  );
}

function DeleteForm({ owned, onCancel, onPending }: { owned: WorkspaceSummary[]; onCancel: () => void; onPending: (pending: boolean) => void }) {
  const { logout } = useSession();
  const [leaving, setLeaving] = useState(false);
  const form = useForm<DeleteValues>({ resolver: zodResolver(deleteSchema), defaultValues: { password: '', confirm: '' } });
  const typed = useWatch({ control: form.control, name: 'confirm' });
  const remove = useAction('deleteAccount', { inline: true, success: 'Your account has been deleted' });
  const wait = useRetryWait(remove.error);
  const busy = remove.pending || leaving;
  const submit = form.handleSubmit(async (v) => {
    if (wait > 0 || busy) return;
    onPending(true);
    const result = await remove.run({ body: { password: v.password, confirm: 'DELETE' } });
    if (!result) return onPending(false);
    setLeaving(true);
    await logout();
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {remove.message && <Banner tone="error">{remove.message}</Banner>}
      <OwnedWorkspaces owned={owned} />
      <Field label="Password" required error={form.formState.errors.password?.message}>
        <PasswordInput autoComplete="current-password" disabled={busy} {...form.register('password')} />
      </Field>
      <Field label="Type DELETE to confirm" required error={form.formState.errors.confirm?.message}>
        <Input autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={busy} {...form.register('confirm')} />
      </Field>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" icon={Trash2} loading={busy} loadingLabel="Deleting" disabled={typed !== 'DELETE' || wait > 0}>
          {waitLabel(wait, 'Delete my account')}
        </Button>
      </div>
    </form>
  );
}

export default function PrivacyPage() {
  const workspaces = useEndpoint('organizations', {}, { staleTime: 5 * 60_000 });
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const download = useAction('privacyExport', { inline: true, success: 'Your data export is downloading' });
  const wait = useRetryWait(download.error);

  const exportData = async () => {
    const data = await download.run();
    if (!data) return;
    saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `mydigitaltoma-data-${dayKey(data.exportedAt)}.json`);
    download.reset();
  };

  return (
    <AccountLayout title="Privacy" description="Download a copy of your data or delete your account.">
      <Panel title="Download your data" icon={Download} description="A JSON file with your profile, workspaces, keywords, competitors and up to 1,000 mentions per workspace.">
        <div className="flex flex-col gap-4">
          {download.message && <Banner tone="error">{download.message}</Banner>}
          <Button variant="secondary" icon={Download} className="self-start" loading={download.pending} loadingLabel="Preparing" disabled={wait > 0} onClick={() => void exportData()}>
            {waitLabel(wait, 'Download my data')}
          </Button>
        </div>
      </Panel>

      <Panel title="Delete account" icon={TriangleAlert} description="This permanently deletes every workspace you own and anonymises your account. It cannot be undone.">
        <QueryState
          query={workspaces}
          compact
          skeleton={
            <SkeletonBlock label="Loading workspaces" className="flex flex-col gap-3">
              <Skeleton className="w-2/3" />
              <Skeleton className="h-11 w-40 rounded-md" />
            </SkeletonBlock>
          }
        >
          {(list) => {
            const owned = list.filter((w) => w.role === 'owner');
            return (
              <>
                <Button variant="danger" icon={Trash2} onClick={() => setOpen(true)}>
                  Delete account
                </Button>
                <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)} title="Delete your account?" description="This cannot be undone.">
                  {open && <DeleteForm owned={owned} onCancel={() => setOpen(false)} onPending={setPending} />}
                </Dialog>
              </>
            );
          }}
        </QueryState>
      </Panel>
    </AccountLayout>
  );
}
