import type { Body, PlatformResponse } from '@mdt/api/platform';
import { Banner, Button, Chip, ConfirmDialog, ErrorText, Field, Select, useToast } from '@mdt/ui';
import { CalendarClock, FilePlus2, RotateCcw, Send } from 'lucide-react';
import { useState } from 'react';
import { useAction, useEndpoint, type Row } from '../../api/hooks';
import { AdminTable } from '../../components/admin-table';
import { buildBody, EmailNotice, FormFields, useBodyForm, useDialog, validateInto, type FieldSpec } from '../../components/form';
import { Cell, DetailDrawer, Facts, IdText, OpenButton, OrgLink, Panel, Status, TextLink } from '../../components/kit';
import { OrganizationPicker } from '../../components/pickers';
import { Page } from '../../components/states';
import { day, formatNumber, label, options, plural, when } from '../../lib/format';

const announcementFields: FieldSpec[] = [
  { name: 'title', label: 'Title', wide: true },
  { name: 'body', label: 'Message', kind: 'textarea', hint: 'Up to 2,000 characters.' },
  { name: 'email', label: 'Also send by email', kind: 'switch', hint: 'Emails go to owners and admins.', initial: false },
];

export function AnnouncementsPage() {
  const form = useBodyForm(announcementFields);
  const [audience, setAudience] = useState<'selected' | 'all'>();
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [audienceError, setAudienceError] = useState<string>();
  const [preview, setPreview] = useState<Body<'announcement'> | null>(null);
  const [result, setResult] = useState<PlatformResponse<'announce'> | null>(null);
  const active = useEndpoint('searchOrganizations', { query: { status: 'active', limit: 1 } }, { enabled: audience === 'all' });
  const send = useAction('announce', { inline: true, success: 'Announcement sent', invalidates: ['mail'], onSuccess: setResult });

  const review = () => {
    setResult(null);
    send.reset();
    const body = buildBody(announcementFields, form.getValues(), false, audience === 'selected' ? { organizationIds: orgs.map((o) => o.id) } : {});
    const checked = validateInto(form, 'announcement', announcementFields, body);
    const missing = !audience ? 'Choose an audience' : audience === 'selected' && !orgs.length ? 'Choose at least one workspace' : undefined;
    setAudienceError(missing);
    if (checked.ok && !missing) setPreview(checked.body as Body<'announcement'>);
  };

  const total = active.data ? (active.data[0]?.total ?? 0) : undefined;
  const recipients = preview?.organizationIds ? plural(preview.organizationIds.length, 'workspace') : `every active workspace${total !== undefined ? ` (${formatNumber(total)})` : ''}`;

  return (
    <Page title="Announcements" description="Send a notice to customers in the app and, if needed, by email.">
      {result && (
        <Banner tone="success" title="Announcement sent" onDismiss={() => setResult(null)} action={result.emailsQueued > 0 ? <TextLink to="/communications/mail?q=announcement">View emails</TextLink> : undefined}>
          Delivered to {plural(result.organizations, 'workspace')}. {plural(result.emailsQueued, 'email')} queued.
        </Banner>
      )}
      <Panel title="New announcement" className="max-w-3xl">
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            review();
          }}
        >
          <Field label="Audience" error={audienceError && !audience ? audienceError : undefined}>
            <Select value={audience} placeholder="Choose who receives this" onValueChange={(v) => { setAudience(v); setAudienceError(undefined); }} options={[{ value: 'selected', label: 'Selected workspaces' }, { value: 'all', label: 'All workspaces' }]} />
          </Field>
          {audience === 'all' && <Banner tone="warning">This goes to every active workspace{total !== undefined ? ` (${formatNumber(total)})` : ''}.</Banner>}
          {audience === 'selected' && (
            <div className="flex flex-col gap-2">
              <OrganizationPicker
                activeOnly
                value={undefined}
                ariaLabel="Add a workspace"
                placeholder="Add a workspace"
                disabled={orgs.length >= 1000}
                onChange={(id, name) => {
                  if (!id) return;
                  setAudienceError(undefined);
                  setOrgs((list) => (list.some((o) => o.id === id) ? list : [...list, { id, name: name ?? id }]));
                }}
              />
              {orgs.length > 0 && (
                <ul aria-label="Selected workspaces" className="flex flex-wrap gap-2">
                  {orgs.map((o) => (
                    <li key={o.id}>
                      <Chip selected onRemove={() => setOrgs((list) => list.filter((x) => x.id !== o.id))}>{o.name}</Chip>
                    </li>
                  ))}
                </ul>
              )}
              {audienceError && <ErrorText>{audienceError}</ErrorText>}
            </div>
          )}
          <FormFields fields={announcementFields} form={form} />
          <div>
            <Button type="submit" icon={Send}>Preview</Button>
          </div>
        </form>
      </Panel>
      <ConfirmDialog
        open={!!preview}
        onOpenChange={(o) => !o && !send.pending && setPreview(null)}
        title="Send this announcement?"
        description={`It will appear in ${recipients}.`}
        confirmLabel="Send announcement"
        destructive={false}
        loading={send.pending}
        error={send.message}
        onConfirm={async () => {
          if (!preview) return;
          if (await send.run({ body: preview })) {
            setPreview(null);
            form.reset();
            setAudience(undefined);
            setOrgs([]);
          }
        }}
      >
        {preview && (
          <div className="flex flex-col gap-3">
            <div className="max-h-64 overflow-y-auto rounded-md border bg-subtle p-4">
              <p className="font-semibold break-words text-fg">{preview.title}</p>
              <p className="mt-2 break-words whitespace-pre-wrap text-fg-soft">{preview.body}</p>
            </div>
            {preview.organizationIds && <p className="text-label text-fg-muted">To: {orgs.map((o) => o.name).join(', ')}</p>}
            {preview.email && <EmailNotice>Owners and admins of these workspaces are also emailed.</EmailNotice>}
          </div>
        )}
      </ConfirmDialog>
    </Page>
  );
}

function useOutcome() {
  const toast = useToast();
  return (what: string, status: string, ok: string, error: string | null) => {
    if (status === ok) toast.success(`${what} ${ok === 'sent' ? 'sent' : 'completed'}`);
    else if (status === 'failed') toast.error(`${what} failed`, error ?? 'The server reported a failure.');
    else toast.info(`${what} is ${label(status).toLowerCase()}`, error ?? 'Check back shortly for the result.');
  };
}

type Mail = Row<'mail'>;
const canRetryMail = (m: Mail) => m.status === 'failed' || m.status === 'pending';

export function MailPage() {
  const dialog = useDialog();
  const outcome = useOutcome();
  const [open, setOpen] = useState<Mail | null>(null);
  const retry = (m: Mail) =>
    dialog.open({
      endpoint: 'retryMail',
      id: m.id,
      title: 'Retry this email?',
      description: `The ${label(m.template)} email is sent to ${m.to_email} again.`,
      submit: 'Retry email',
      invalidates: ['mail', 'system'],
      onDone: (r) => {
        outcome('Email', r.status, 'sent', r.last_error);
        setOpen(null);
      },
    });
  return (
    <Page title="Email" description="Every email the platform has queued or sent.">
      <AdminTable
        endpoint="mail"
        caption="Emails"
        search="Search recipient or template"
        statuses={options(['pending', 'sending', 'sent', 'failed'])}
        onRowClick={setOpen}
        empty="No emails yet"
        columns={[
          { id: 'to', header: 'Recipient', cell: (m) => <Cell main={<OpenButton onClick={() => setOpen(m)}>{m.to_email}</OpenButton>} sub={label(m.template)} /> },
          { id: 'org', header: 'Workspace', hideBelow: 'md', cell: (m) => <OrgLink id={m.organization_id} /> },
          { id: 'status', header: 'Status', cell: (m) => <Status value={m.status} /> },
          { id: 'attempts', header: 'Attempts', align: 'right', hideBelow: 'lg', cell: (m) => formatNumber(m.attempts) },
          { id: 'created', header: 'Created', hideBelow: 'lg', cell: (m) => when(m.created_at) },
          { id: 'a', header: 'Actions', align: 'right', hideBelow: 'md', cell: (m) => canRetryMail(m) && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => retry(m)}>Retry</Button> },
        ]}
      />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={open.to_email} description={label(open.template)} footer={canRetryMail(open) ? <Button icon={RotateCcw} onClick={() => retry(open)}>Retry email</Button> : undefined}>
          <Facts items={[['Status', <Status key="s" value={open.status} />], ['Attempts', formatNumber(open.attempts)], ['Workspace', <OrgLink key="o" id={open.organization_id} />], ['Created', when(open.created_at)], ['Sent', when(open.sent_at)], ['Email ID', <IdText key="i" id={open.id} />]]} />
          {open.last_error && <Banner tone="error" title="Last error">{open.last_error}</Banner>}
        </DetailDrawer>
      )}
      {dialog.element}
    </Page>
  );
}

const jobStatuses = options(['pending', 'generating', 'completed', 'failed']);
type Report = Row<'reports'>;
const canRegenerate = (r: Report) => r.status === 'failed' || r.status === 'completed';
const period = (r: Report) => `${day(r.period_start)} – ${day(r.period_end)}`;

export function ReportsPage() {
  const dialog = useDialog();
  const outcome = useOutcome();
  const [open, setOpen] = useState<Report | null>(null);
  const regenerate = (r: Report) =>
    dialog.open({
      endpoint: 'regenerateReport',
      id: r.id,
      title: 'Regenerate this report?',
      description: `The report for ${r.organization_name ?? 'this workspace'} covering ${period(r)} is generated again.`,
      emails: 'The workspace is emailed the regenerated report.',
      submit: 'Regenerate',
      invalidates: ['reports', 'system', 'mail'],
      onDone: (res) => {
        outcome('Report', res.status, 'completed', res.error_message);
        setOpen(null);
      },
    });
  return (
    <Page
      title="Reports"
      description="Monthly reports generated for workspaces."
      actions={
        <>
          <Button variant="secondary" icon={CalendarClock} onClick={() => dialog.open({ endpoint: 'scheduleReports', title: 'Schedule monthly reports', description: 'Queues a report for each workspace that has automatic monthly reports on.', fields: [{ name: 'month', label: 'Month', kind: 'month', optional: true, hint: 'Defaults to last month.', wide: true }], emails: 'Each workspace is emailed when its report is ready.', submit: 'Schedule reports', success: (r) => (r.queued ? `${plural(r.queued, 'report')} queued for ${r.period}` : `No reports were queued for ${r.period}`), invalidates: ['reports'] })}>Schedule monthly</Button>
          <Button icon={FilePlus2} onClick={() => dialog.open({ endpoint: 'createReport', title: 'Generate a report', description: 'The report is generated now. This can take a minute.', fields: [{ name: 'organizationId', label: 'Workspace', kind: 'org', wide: true }, { name: 'month', label: 'Month', kind: 'month', optional: true, hint: 'Defaults to the current month.', wide: true }], emails: 'The workspace is emailed the report.', submit: 'Generate report', invalidates: ['reports', 'system', 'mail'], onDone: (r) => outcome('Report', r.status, 'completed', r.error_message) })}>Generate report</Button>
        </>
      }
    >
      <AdminTable
        endpoint="reports"
        caption="Reports"
        statuses={jobStatuses}
        onRowClick={setOpen}
        empty="No reports yet"
        columns={[
          { id: 'org', header: 'Workspace', cell: (r) => <OrgLink id={r.organization_id} name={r.organization_name} /> },
          { id: 'period', header: 'Period', cell: (r) => <OpenButton onClick={() => setOpen(r)}>{period(r)}</OpenButton> },
          { id: 'status', header: 'Status', cell: (r) => <Status value={r.status} /> },
          { id: 'trigger', header: 'Trigger', hideBelow: 'md', cell: (r) => label(r.trigger) },
          { id: 'created', header: 'Created', hideBelow: 'lg', cell: (r) => when(r.created_at) },
          { id: 'a', header: 'Actions', align: 'right', hideBelow: 'md', cell: (r) => canRegenerate(r) && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => regenerate(r)}>Regenerate</Button> },
        ]}
      />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={open.organization_name ?? 'Report'} description={period(open)} footer={canRegenerate(open) ? <Button icon={RotateCcw} onClick={() => regenerate(open)}>Regenerate</Button> : undefined}>
          <Facts items={[['Status', <Status key="s" value={open.status} />], ['Trigger', label(open.trigger)], ['Attempts', formatNumber(open.attempts)], ['Created', when(open.created_at)], ['Finished', when(open.finished_at)], ['Delivered', when(open.delivered_at)], ['Report ID', <IdText key="i" id={open.id} />]]} />
          {open.error_message && <Banner tone="error">{open.error_message}</Banner>}
        </DetailDrawer>
      )}
      {dialog.element}
    </Page>
  );
}

type Export = Row<'exports'>;

export function ExportsPage() {
  const dialog = useDialog();
  const [open, setOpen] = useState<Export | null>(null);
  const retry = (e: Export) =>
    dialog.open({ endpoint: 'retryExport', id: e.id, title: 'Retry this export?', description: `The ${label(e.format)} export for ${e.organization_name ?? 'this workspace'} is queued again.`, submit: 'Retry export', success: 'Export queued again', invalidates: ['exports', 'system'], onDone: () => setOpen(null) });
  return (
    <Page title="Exports" description="Data exports requested by customers.">
      <AdminTable
        endpoint="exports"
        caption="Exports"
        statuses={jobStatuses}
        onRowClick={setOpen}
        empty="No exports yet"
        columns={[
          { id: 'org', header: 'Workspace', cell: (e) => <OrgLink id={e.organization_id} name={e.organization_name} /> },
          { id: 'created', header: 'Created', cell: (e) => <OpenButton onClick={() => setOpen(e)}>{when(e.created_at)}</OpenButton> },
          { id: 'format', header: 'Format', hideBelow: 'md', cell: (e) => label(e.format) },
          { id: 'status', header: 'Status', cell: (e) => <Status value={e.status} /> },
          { id: 'rows', header: 'Rows', align: 'right', hideBelow: 'lg', cell: (e) => (e.row_count === null ? '—' : formatNumber(e.row_count)) },
          { id: 'a', header: 'Actions', align: 'right', hideBelow: 'md', cell: (e) => e.status === 'failed' && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => retry(e)}>Retry</Button> },
        ]}
      />
      {open && (
        <DetailDrawer open onClose={() => setOpen(null)} title={open.organization_name ?? 'Export'} description={`${label(open.format)} export`} footer={open.status === 'failed' ? <Button icon={RotateCcw} onClick={() => retry(open)}>Retry export</Button> : undefined}>
          <Facts items={[['Status', <Status key="s" value={open.status} />], ['Rows', open.row_count === null ? '—' : formatNumber(open.row_count)], ['Created', when(open.created_at)], ['Finished', when(open.finished_at)], ['Export ID', <IdText key="i" id={open.id} />]]} />
          {open.error_message && <Banner tone="error">{open.error_message}</Banner>}
        </DetailDrawer>
      )}
      {dialog.element}
    </Page>
  );
}
