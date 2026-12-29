import { useState } from 'react';
import {
  Banner,
  BottomSheet,
  Button,
  CommandPalette,
  ConfirmDialog,
  Dialog,
  Drawer,
  Dropdown,
  Field,
  IconButton,
  Input,
  NotificationCentre,
  Popover,
  Skeleton,
  SkeletonBlock,
  StagedProgress,
  StatSkeleton,
  ListSkeleton,
  ChartSkeleton,
  StateView,
  Tooltip,
  icons,
  useCommandShortcut,
  useToast,
  type NotificationItem,
  type StateKind,
} from '../src';
import { Grid, Section, Spec } from './kit';

export function Overlays() {
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [palette, setPalette] = useState(false);
  const [stage, setStage] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    { id: '1', title: 'Negative spike detected', body: '8 negative mentions in the last 24 hours.', time: '12 min ago', unread: true, icon: icons.alert },
    { id: '2', title: 'November report is ready', body: 'Your monthly PDF can be downloaded.', time: '2 h ago', unread: true, icon: icons.reports },
    { id: '3', title: 'Payment received', time: 'Yesterday', unread: false, icon: icons.billing },
  ]);
  useCommandShortcut(() => setPalette((p) => !p));
  const commands = [
    { id: 'd', label: 'Dashboard', group: 'Monitor', icon: icons.overview, shortcut: 'G D' },
    { id: 'm', label: 'Mentions', group: 'Monitor', icon: icons.mentions, shortcut: 'G M' },
    { id: 'i', label: 'Insights', group: 'Monitor', icon: icons.insights },
    { id: 'r', label: 'Reports', group: 'Output', icon: icons.reports },
    { id: 'b', label: 'Billing', group: 'Workspace', icon: icons.billing },
    { id: 'x', label: 'Audit log (owner only)', group: 'Workspace', icon: icons.lock, disabled: true },
  ].map((c) => ({ ...c, onSelect: () => toast.info(`Opened ${c.label}`) }));

  const form = (
    <div className="flex flex-col gap-4">
      <Field label="Name"><Input defaultValue="Delivery complaints" /></Field>
      <Field label="Word to watch"><Input placeholder="refund" /></Field>
    </div>
  );

  return (
    <>
      <Section id="overlays" title="Overlays" intro="Floating glass over the page. Forms inside dialogs and drawers sit on solid surfaces.">
        <div className="brand-gradient relative flex flex-wrap items-center gap-3 overflow-hidden rounded-xl p-8">
          <div aria-hidden="true" className="pattern-grid absolute inset-0" />
          <Dialog trigger={<Button>Dialog</Button>} title="New alert" description="Get told when this comes up." footer={<Button onClick={() => toast.success('Alert saved')}>Save alert</Button>}>
            {form}
          </Dialog>
          <Drawer trigger={<Button variant="secondary">Drawer</Button>} title="Edit search word" description="Changes apply from the next search." footer={<Button onClick={() => toast.success('Saved')}>Save</Button>}>
            {form}
          </Drawer>
          <BottomSheet open={sheet} onOpenChange={setSheet} trigger={<Button variant="secondary">Bottom sheet</Button>} title="Filters" footer={<Button onClick={() => setSheet(false)}>Done</Button>}>
            {form}
          </BottomSheet>
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            trigger={<Button variant="danger">Delete</Button>}
            title="Delete this alert?"
            description="Its history will be deleted too. This cannot be undone."
            confirmLabel="Delete alert"
            loading={busy}
            onConfirm={() => {
              setBusy(true);
              window.setTimeout(() => {
                setBusy(false);
                setConfirm(false);
                toast.success('Alert deleted');
              }, 900);
            }}
          />
          <Popover label="About this" trigger={<Button variant="secondary">Popover</Button>}>
            <p className="font-semibold text-fg">Usage resets monthly</p>
            <p className="mt-1 text-body text-fg-soft">Allowances start again on the first day of each calendar month.</p>
          </Popover>
          <Dropdown
            trigger={<Button variant="secondary" iconRight={icons.filter}>Dropdown</Button>}
            header="Actions"
            align="start"
            items={[
              { label: 'Bookmark', icon: icons.bookmark, shortcut: 'B', onSelect: () => toast.info('Bookmarked') },
              { label: 'Export', icon: icons.download, onSelect: () => toast.info('Exporting') },
              { label: 'Correct sentiment', icon: icons.settings, disabled: true, onSelect: () => undefined },
              'separator',
              { label: 'Remove', icon: icons.alert, danger: true, onSelect: () => toast.error('Removed (sample)') },
            ]}
          />
          <Tooltip content="Search" shortcut="⌘K">
            <IconButton icon={icons.search} label="Search" variant="secondary" onClick={() => setPalette(true)} />
          </Tooltip>
          <div className="relative rounded-md bg-card">
            <NotificationCentre
              items={notifications}
              onSelect={(item) => {
                setNotifications((all) => all.map((n) => (n.id === item.id ? { ...n, unread: false } : n)));
                toast.info(item.title);
              }}
              onMarkAllRead={() => setNotifications((all) => all.map((n) => ({ ...n, unread: false })))}
            />
          </div>
        </div>
        <CommandPalette open={palette} onOpenChange={setPalette} commands={commands} onSearch={(q) => toast.info(`Searching mentions for “${q}”`)} />
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => setPalette(true)} icon={icons.search}>Command palette (Ctrl/Cmd+K)</Button>
          <Dialog trigger={<Button variant="ghost">Loading dialog</Button>} title="Loading report" loading />
          <Dialog trigger={<Button variant="ghost">Error dialog</Button>} title="Change plan" error="This plan change could not be started.">
            <p>Nothing was charged.</p>
          </Dialog>
          <Dropdown trigger={<Button variant="ghost">Loading menu</Button>} loading items={[]} />
          <span className="inline-flex items-center gap-1 text-label text-fg-muted">
            Empty and error notifications
            <NotificationCentre items={[]} onSelect={() => undefined} />
            <NotificationCentre items={[]} onSelect={() => undefined} error="Notifications could not be loaded." onRetry={() => toast.info('Retrying')} />
          </span>
        </div>
      </Section>

      <Section id="feedback" title="Feedback">
        <Grid>
          <Spec name="Toast">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => toast.success('Search finished. 12 new mentions.')}>Success</Button>
              <Button variant="secondary" onClick={() => toast.show({ tone: 'info', title: 'Export started', description: 'You can keep working.' })}>Info</Button>
              <Button variant="secondary" onClick={() => toast.show({ tone: 'warning', title: '80% of mentions used', action: { label: 'View add-ons', onClick: () => toast.info('Add-ons') } })}>Warning</Button>
              <Button variant="secondary" onClick={() => toast.error('Could not save tags', 'Your changes were undone.')}>Error</Button>
              <Button variant="secondary" onClick={() => { const close = toast.show({ tone: 'loading', title: 'Preparing report' }); window.setTimeout(() => { close(); toast.success('Report ready'); }, 1800); }}>Loading</Button>
            </div>
          </Spec>
          <Spec name="Staged progress">
            <StagedProgress stages={['Searching public pages…', 'Gathering results…', 'Saving mentions…', 'Almost there. This can take a minute.']} current={stage} />
            <Button variant="secondary" size="sm" className="self-start" onClick={() => setStage((s) => (s + 1) % 4)}>Next stage</Button>
          </Spec>
        </Grid>
        <div className="mt-8">
          <Spec name="Banner" plain>
            <div className="flex flex-col gap-3">
              <Banner tone="info" title="Trial ends in 6 days" action={<Button size="sm" onClick={() => toast.info('Plans')}>Choose a plan</Button>}>Keep monitoring without a break.</Banner>
              <Banner tone="success">Search finished. 12 new mentions.</Banner>
              <Banner tone="warning">You have used 80% of this month’s mentions.</Banner>
              <Banner tone="error">YouTube could not be searched. Other sources finished.</Banner>
              <Banner tone="loading">Searching sources for new mentions…</Banner>
              {dismissed ? (
                <Button variant="link" size="sm" className="self-start" onClick={() => setDismissed(false)}>Restore banner</Button>
              ) : (
                <Banner tone="neutral" onDismiss={() => setDismissed(true)}>A dismissible notice.</Banner>
              )}
            </div>
          </Spec>
        </div>
      </Section>

      <Section id="states" title="States" intro="Each screen reuses these states. Empty states always offer the next action.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div className="depth-card p-surface rounded-lg md:col-span-2 xl:col-span-1">
            <StateView kind="empty" title="No reports yet" description="Create your first monthly report." action={<Button icon={icons.add} onClick={() => toast.info('Create report')}>Create report</Button>} />
          </div>
          {(['error', 'forbidden', 'locked', 'paused', 'offline'] as StateKind[]).map((kind) => (
            <div key={kind} className="depth-card p-surface flex items-center rounded-lg">
              <StateView
                kind={kind}
                compact
                onRetry={kind === 'error' || kind === 'offline' ? () => toast.info('Retrying') : undefined}
                details={kind === 'error' ? 'HTTP 503 NOT_CONFIGURED' : undefined}
                action={kind === 'locked' || kind === 'paused' ? <Button size="sm" onClick={() => toast.info('Billing')}>{kind === 'locked' ? 'See plans' : 'Renew plan'}</Button> : undefined}
              />
            </div>
          ))}
        </div>
        <div className="mt-10">
          <Spec name="Skeletons" plain>
            <SkeletonBlock label="Skeleton examples" className="grid gap-4 lg:grid-cols-3">
              <StatSkeleton />
              <div className="depth-card p-surface rounded-lg"><ListSkeleton rows={3} /></div>
              <div className="depth-card p-surface flex flex-col gap-4 rounded-lg"><Skeleton className="w-1/3" /><ChartSkeleton /></div>
            </SkeletonBlock>
          </Spec>
        </div>
      </Section>
    </>
  );
}
