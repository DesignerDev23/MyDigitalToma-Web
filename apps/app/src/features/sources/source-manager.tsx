import { zodResolver } from '@hookform/resolvers/zod';
import { isApiError, type FacebookPage, type RssFeed, type Source } from '@mdt/api';
import { Badge, Banner, Button, Card, cn, EmptyState, Field, IconButton, IconTile, Input, ListSkeleton, SkeletonBlock, sourceInfo, Switch, type StatusTone } from '@mdt/ui';
import { Lock, Plus, RefreshCw, Rss, Trash2, Users } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAction, useSetCached, useUsage } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { CardsLoading, Confirm, Details, ExternalLinkTo, Panel, TextLink, useConfirm } from '../../components/kit';
import { QueryState } from '../../components/states';
import { errorMessage, normaliseBrand } from '../../lib/errors';
import { normaliseUrl } from '../../lib/labels';
import { useCan } from '../../permissions/gate';
import { timeAgo } from '../../shell/notifications';

const health: Record<Source['status'], { label: string; tone: StatusTone; note: string }> = {
  connected: { label: 'Connected', tone: 'positive', note: 'Working normally.' },
  not_set_up: { label: 'Not set up yet', tone: 'pending', note: 'This source is not ready to collect yet.' },
  limited: { label: 'Limited', tone: 'warning', note: 'Coverage from this source is limited right now.' },
  error: { label: 'Needs attention', tone: 'negative', note: 'The last check could not reach this source.' },
};

const about: Record<string, string> = {
  newsapi: 'News websites and online publications.',
  google_news: 'Headlines gathered by Google News.',
  rss: 'Built-in feeds and any you add yourself.',
  youtube: 'Videos that mention your tracked words.',
  x: 'Public posts on X.',
  instagram: 'Posts found through hashtags made from your tracked words.',
  facebook: 'Public posts found by keyword, plus pages you add.',
};

function SourceCard({ source, locked }: { source: Source; locked: boolean }) {
  const info = sourceInfo(source.connector_code);
  const write = useCan()('sources.update');
  const setCached = useSetCached();
  const patch = (next: Partial<Source>) => setCached('sources', (list) => list.map((s) => (s.id === source.id ? { ...s, ...next } : s)));
  const toggle = useAction('updateSource', {
    invalidates: ['sources'],
    success: (s) => `${info.label} turned ${s.enabled ? 'on' : 'off'}`,
    onSuccess: (s) => patch({ enabled: s.enabled }),
  });
  const check = useAction('checkSource', {
    invalidates: ['sources'],
    failure: `Could not check ${info.label}`,
    success: (r) => `${info.label}: ${(health[r.status] ?? health.not_set_up).label}`,
    onSuccess: (r) => patch({ status: r.status, status_message: r.message, last_checked_at: new Date().toISOString() }),
  });
  const h = health[source.status] ?? health.not_set_up;
  const checked = !!source.last_checked_at;
  return (
    <Card as="article" className={cn('flex min-w-0 flex-col gap-4', locked && 'border-dashed bg-subtle shadow-none')}>
      <div className="flex items-start gap-3">
        <IconTile icon={info.icon} active={!locked && source.enabled} />
        <div className="min-w-0 flex-1">
          <h3 className="text-card-title">{info.label}</h3>
          <p className="mt-0.5 text-label text-fg-muted">{about[source.connector_code] ?? 'Mentions from this source.'}</p>
        </div>
        {!locked &&
          (write ? (
            <Switch hideLabel label={`Collect from ${info.label}`} checked={source.enabled} loading={toggle.pending} onCheckedChange={(enabled) => void toggle.run({ id: source.id, body: { enabled } })} />
          ) : (
            <Badge tone={source.enabled ? 'info' : 'pending'}>{source.enabled ? 'On' : 'Off'}</Badge>
          ))}
      </div>
      {locked ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <Badge icon={Lock}>Not in your plan</Badge>
          <TextLink to="/billing">Upgrade</TextLink>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <Badge tone={checked ? h.tone : 'pending'}>{checked ? h.label : 'Not checked yet'}</Badge>
            <p className="text-label text-fg-soft">{checked ? `${h.note} Last checked ${timeAgo(source.last_checked_at!).toLowerCase()}.` : 'Run a check to see whether this source is working.'}</p>
            {checked && source.status !== 'connected' && <Details text={source.status_message && normaliseBrand(source.status_message)} />}
          </div>
          <div className="mt-auto border-t pt-3">
            <Button variant="secondary" size="sm" icon={RefreshCw} loading={check.pending} loadingLabel="Checking" aria-label={`Check ${info.label} now`} onClick={() => void check.run({ id: source.id })}>
              Check now
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

export function SourceGrid({ compact }: { compact?: boolean }) {
  const sources = useEndpoint('sources');
  const usage = useUsage();
  return (
    <QueryState query={sources} skeleton={<CardsLoading count={3} />}>
      {(list) => {
        const visible = list.filter((s) => s.connector_code !== 'smart_search');
        if (!visible.length) return <EmptyState title="No sources yet" description="Sources are being prepared for this workspace." onRetry={() => void sources.refetch()} retrying={sources.isFetching} />;
        const allowed = usage.data?.limits.allowed_sources;
        return (
          <div className={cn('grid gap-4 sm:grid-cols-2', !compact && 'xl:grid-cols-3')}>
            {visible.map((s) => (
              <SourceCard key={s.id} source={s} locked={!!allowed && s.connector_code !== 'rss' && !allowed.includes(s.connector_code)} />
            ))}
          </div>
        );
      }}
    </QueryState>
  );
}

const sameUrl = (a: string, b: string) => a.replace(/\/+$/, '').toLowerCase() === b.replace(/\/+$/, '').toLowerCase();
const isPublicHost = (url: string) => {
  const host = new URL(url).hostname;
  return !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(host) && !host.endsWith('.local') && !host.endsWith('.internal');
};
export const isFacebookUrl = (url: string) => {
  const parsed = new URL(url);
  return ['facebook.com', 'www.facebook.com', 'm.facebook.com'].includes(parsed.hostname) && parsed.pathname.length > 1;
};

const linkSchema = (facebook: boolean) =>
  z.object({
    url: z
      .string()
      .trim()
      .min(1, facebook ? 'Enter the page address' : 'Enter the feed address')
      .refine((v) => !!normaliseUrl(v), 'Enter a valid web address')
      .refine((v) => {
        const url = normaliseUrl(v);
        return !url || (facebook ? isFacebookUrl(url) : isPublicHost(url));
      }, facebook ? 'Use a facebook.com page address' : 'Use a public web address'),
    name: z.string().trim().max(160, 'Use 160 characters or fewer'),
  });

function LinkForm({ facebook, existing, onAdd, pending, error }: { facebook?: boolean; existing: string[]; onAdd: (url: string, name?: string) => Promise<unknown>; pending: boolean; error?: string }) {
  const form = useForm<{ url: string; name: string }>({ resolver: zodResolver(linkSchema(!!facebook)), defaultValues: { url: '', name: '' } });
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (v) => {
    const url = normaliseUrl(v.url)!;
    if (existing.some((e) => sameUrl(e, url))) return form.setError('url', { message: facebook ? 'This page is already added' : 'This feed is already added' });
    if (await onAdd(url, v.name || undefined)) form.reset();
  });
  return (
    <form noValidate onSubmit={submit} className="mb-5 flex flex-col gap-3 rounded-md bg-subtle p-4">
      {error && <Banner tone="error">{error}</Banner>}
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Field label={facebook ? 'Facebook page address' : 'Feed address'} error={errors.url?.message}>
          <Input inputMode="url" placeholder={facebook ? 'facebook.com/yourpage' : 'example.com/feed'} {...form.register('url')} />
        </Field>
        <Field label={facebook ? 'Page name' : 'Feed name'} optional error={errors.name?.message}>
          <Input maxLength={160} {...form.register('name')} />
        </Field>
      </div>
      <Button type="submit" icon={Plus} variant="secondary" loading={pending} className="self-start">
        {facebook ? 'Add page' : 'Add feed'}
      </Button>
    </form>
  );
}

const listSkeleton = (
  <SkeletonBlock label="Loading">
    <ListSkeleton rows={3} />
  </SkeletonBlock>
);
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

export function RssFeeds() {
  const feeds = useEndpoint('rssFeeds');
  const write = useCan()('sources.update');
  const confirm = useConfirm<RssFeed>();
  const create = useAction('createRssFeed', {
    invalidates: ['rssFeeds'],
    success: 'Feed added',
    inline: true,
    describe: (e) => (isApiError(e) && e.status >= 500 ? 'We could not add this feed. Check that it is a public RSS address and is not already listed.' : errorMessage(e)),
  });
  const remove = useAction('deleteRssFeed', { invalidates: ['rssFeeds'], success: 'Feed removed', inline: true });
  return (
    <Panel title="RSS feeds" icon={Rss} description="Built-in feeds are included. Add your own to follow specific publications.">
      <QueryState query={feeds} skeleton={listSkeleton} compact>
        {(list) => (
          <>
            {write && <LinkForm existing={list.map((f) => f.url)} pending={create.pending} error={create.message} onAdd={(url, title) => create.run({ body: { url, title } })} />}
            {list.length ? (
              <ul className="divide-y">
                {list.map((f) => (
                  <li key={f.id} className="py-row flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-fg">
                        <span className="break-words">{f.title || host(f.url)}</span>
                        {!f.organization_id && <Badge tone="info">Built in</Badge>}
                        {!f.enabled && <Badge>Off</Badge>}
                        {f.last_error && <Badge tone="warning">Last fetch failed</Badge>}
                      </p>
                      <ExternalLinkTo href={f.url} className="max-w-full text-label break-all">
                        {f.url}
                      </ExternalLinkTo>
                      <p className="text-label text-fg-muted">{f.last_fetched_at ? `Last fetched ${timeAgo(f.last_fetched_at).toLowerCase()}` : 'Not fetched yet'}</p>
                      <Details text={f.last_error} />
                    </div>
                    {write && f.organization_id && (
                      <IconButton
                        icon={Trash2}
                        label={`Remove ${f.title || f.url}`}
                        onClick={() => {
                          remove.reset();
                          confirm.ask(f);
                        }}
                      />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState compact icon={Rss} title="No feeds yet" description={write ? 'Add a feed address above.' : 'An owner or admin can add feeds.'} />
            )}
          </>
        )}
      </QueryState>
      <Confirm state={confirm} confirmLabel="Remove" title={(f) => `Remove ${f.title || host(f.url)}?`} description={() => 'New mentions will no longer be collected from this feed.'} onConfirm={(f) => remove.run({ id: f.id })} pending={remove.pending} error={remove.message} />
    </Panel>
  );
}

function PageRow({ page, write, onDelete }: { page: FacebookPage; write: boolean; onDelete: () => void }) {
  const setCached = useSetCached();
  const name = page.page_name || page.page_url.replace(/^https?:\/\/(www\.)?/, '');
  const toggle = useAction('updateFacebookPage', {
    invalidates: ['facebookPages'],
    success: (p) => `${name} turned ${p.enabled ? 'on' : 'off'}`,
    onSuccess: (p) => setCached('facebookPages', (list) => list.map((x) => (x.id === p.id ? { ...x, enabled: p.enabled } : x))),
  });
  return (
    <li className="py-row flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words text-fg">{name}</p>
        <ExternalLinkTo href={page.page_url} className="max-w-full text-label break-all">
          {page.page_url}
        </ExternalLinkTo>
      </div>
      {write ? (
        <div className="flex items-center gap-2">
          <Switch hideLabel label={`Collect from ${name}`} checked={page.enabled} loading={toggle.pending} onCheckedChange={(enabled) => void toggle.run({ id: page.id, body: { enabled } })} />
          <IconButton icon={Trash2} label={`Remove ${name}`} onClick={onDelete} />
        </div>
      ) : (
        <Badge tone={page.enabled ? 'info' : 'pending'}>{page.enabled ? 'On' : 'Off'}</Badge>
      )}
    </li>
  );
}

export function FacebookPages() {
  const pages = useEndpoint('facebookPages');
  const usage = useUsage();
  const write = useCan()('sources.update');
  const confirm = useConfirm<FacebookPage>();
  const create = useAction('createFacebookPage', {
    invalidates: ['facebookPages'],
    success: 'Page added',
    inline: true,
    describe: (e) => (isApiError(e) && e.status >= 500 ? 'We could not add this page. It may already be listed.' : errorMessage(e)),
  });
  const remove = useAction('deleteFacebookPage', { invalidates: ['facebookPages'], success: 'Page removed', inline: true });
  const locked = !!usage.data && !usage.data.limits.allowed_sources.includes('facebook');
  return (
    <Panel title="Facebook pages" icon={Users} description="These pages add to the automatic keyword-based Facebook collection.">
      {locked && (
        <Banner tone="neutral" icon={Lock} className="mb-4" action={<TextLink to="/billing">Upgrade</TextLink>}>
          Facebook collection is not included in your current plan.
        </Banner>
      )}
      <QueryState query={pages} skeleton={listSkeleton} compact>
        {(list) => (
          <>
            {write && <LinkForm facebook existing={list.map((p) => p.page_url)} pending={create.pending} error={create.message} onAdd={(pageUrl, pageName) => create.run({ body: { pageUrl, pageName } })} />}
            {list.length ? (
              <ul className="divide-y">
                {list.map((p) => (
                  <PageRow
                    key={p.id}
                    page={p}
                    write={write}
                    onDelete={() => {
                      remove.reset();
                      confirm.ask(p);
                    }}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState compact icon={Users} title="No Facebook pages added" description={write ? 'Add a page above to follow its posts.' : 'An owner or admin can add pages.'} />
            )}
          </>
        )}
      </QueryState>
      <Confirm state={confirm} confirmLabel="Remove" title={(p) => `Remove ${p.page_name || 'this page'}?`} description={() => 'Posts from this page will no longer be collected directly.'} onConfirm={(p) => remove.run({ id: p.id })} pending={remove.pending} error={remove.message} />
    </Panel>
  );
}
