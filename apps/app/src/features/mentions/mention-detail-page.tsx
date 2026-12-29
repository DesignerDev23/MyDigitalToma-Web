import { zodResolver } from '@hookform/resolvers/zod';
import { languages, sentiments, type CorrectionInput, type MentionDetail } from '@mdt/api';
import { Badge, Banner, Button, cn, Dialog, EmptyState, Field, foundBySearch, IconTile, Input, Select, SentimentChip, Skeleton, sourceInfo, Switch, Textarea, Timeline, transitions } from '@mdt/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, History, Pencil, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useLocation, useParams } from 'react-router';
import { z } from 'zod';
import { useAction, useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { BackLink, Details, ExternalLinkTo, Fact, Panel, TextLink } from '../../components/kit';
import { PageSkeleton, QueryState, useTitle } from '../../components/states';
import { analysisLabel, discoveryLabel, formatDateTime, humanise, languageLabel, languageOptions, mentionDate, mentionTitle, sentimentLabel, sentimentOptions } from '../../lib/labels';
import { drill, mentionsLink } from '../../lib/mention-filters';
import { useCan } from '../../permissions/gate';
import { useWorkspace } from '../../session/session-provider';
import { cachedMentions, patchMention, useBookmark } from './mention-data';
import { TagsField } from './tag-dialog';

const fieldLabels: Record<string, string> = { sentiment: 'Sentiment', topic: 'Topic', relevant: 'Relevance', summary: 'Summary', language: 'Language' };

function correctionValue(field: string, value: string | number | boolean | null) {
  if (value === null || value === '') return 'Empty';
  if (field === 'relevant') return value === true || value === 'true' ? 'Relevant' : 'Not relevant';
  if (field === 'sentiment') return sentimentLabel(String(value));
  if (field === 'language') return languageLabel(String(value));
  return String(value);
}

const schema = z.object({
  sentiment: z.string(),
  topic: z.string().trim().max(80, 'Use 80 characters or fewer'),
  summary: z.string().trim().max(600, 'Use 600 characters or fewer'),
  language: z.string(),
  relevant: z.boolean(),
});
type Values = z.infer<typeof schema>;

export function changesFor(m: MentionDetail, v: Values): CorrectionInput {
  const out: CorrectionInput = {};
  const sentiment = sentiments.find((s) => s === v.sentiment);
  if (sentiment && sentiment !== m.sentiment) out.sentiment = sentiment;
  const language = languages.find((l) => l === v.language);
  if (language && language !== m.language) out.language = language;
  if (v.topic && v.topic !== (m.topic ?? '')) out.topic = v.topic;
  if (v.summary && v.summary !== (m.summary ?? '')) out.summary = v.summary;
  if (v.relevant !== (m.relevant ?? true)) out.relevant = v.relevant;
  return out;
}

function CorrectionForm({ mention, onDone }: { mention: MentionDetail; onDone: () => void }) {
  const client = useQueryClient();
  const workspace = useWorkspace();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { sentiment: mention.sentiment ?? '', topic: mention.topic ?? '', summary: mention.summary ?? '', language: languages.find((l) => l === mention.language) ?? '', relevant: mention.relevant ?? true },
  });
  const save = useAction('correctMention', {
    invalidates: ['mention', 'dashboard', 'insights'],
    success: 'Correction saved',
    inline: true,
    onSuccess: (updated) => {
      patchMention(client, workspace.id, updated.id, updated);
      onDone();
    },
  });
  const errors = form.formState.errors;
  const values = form.watch();
  const changes = changesFor(mention, { ...values, topic: values.topic.trim(), summary: values.summary.trim() });
  const count = Object.keys(changes).length;
  const submit = form.handleSubmit((v) => {
    const body = changesFor(mention, v);
    if (Object.keys(body).length) void save.run({ id: mention.id, body });
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {save.message && <Banner tone="error">{save.message}</Banner>}
      <Controller control={form.control} name="relevant" render={({ field }) => <Switch label="Relevant to your brand" description="Mentions marked not relevant are muted in lists." checked={field.value} onCheckedChange={field.onChange} />} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sentiment">
          <Controller control={form.control} name="sentiment" render={({ field }) => <Select value={field.value || undefined} onValueChange={field.onChange} options={sentimentOptions} placeholder="Choose sentiment" />} />
        </Field>
        <Field label="Language">
          <Controller control={form.control} name="language" render={({ field }) => <Select value={field.value || undefined} onValueChange={field.onChange} options={languageOptions} placeholder="Choose language" />} />
        </Field>
      </div>
      <Field label="Topic" error={errors.topic?.message}>
        <Input maxLength={80} {...form.register('topic')} />
      </Field>
      <Field label="Summary" error={errors.summary?.message} hint={`${values.summary.length} of 600 characters`}>
        <Textarea maxLength={600} rows={4} {...form.register('summary')} />
      </Field>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="mr-auto text-label text-fg-muted">{count ? `${count} ${count === 1 ? 'change' : 'changes'}` : 'No changes yet'}</p>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.pending} disabled={!count}>
          Save correction
        </Button>
      </div>
    </form>
  );
}

function Label({ mention, field }: { mention: MentionDetail; field: string }) {
  return (
    <>
      {fieldLabels[field]}
      {mention.corrected_fields.includes(field) && (
        <Badge tone="info" icon={Pencil}>
          Corrected
        </Badge>
      )}
    </>
  );
}

export default function MentionDetailPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const client = useQueryClient();
  const workspace = useWorkspace();
  const query = useEndpoint('mention', { id }, {
    placeholderData: () => {
      const known = cachedMentions(client, workspace.id).find((m) => m.id === id);
      return known && { ...known, corrections: [] };
    },
  });
  useTitle(query.data ? mentionTitle(query.data) : 'Mention');
  const members = useEndpoint('memberships', {}, { staleTime: 5 * 60_000, enabled: !!query.data?.corrections.length });
  const bookmark = useBookmark();
  const can = useCan();
  const tz = useTimeZone();
  const [editing, setEditing] = useState(false);
  const from = (location.state as { from?: string } | null)?.from;
  const back = from?.startsWith('/mentions') ? from : '/mentions';

  return (
    <>
      <BackLink to={back}>Mentions</BackLink>
      <QueryState query={query} skeleton={<PageSkeleton />}>
        {(m) => {
          const source = sourceInfo(m.source);
          const bookmarked = !!m.bookmarked_at;
          const correct = can('mentions.correct');
          return (
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="flex min-w-0 flex-col gap-5">
                <motion.article layoutId={`mention-${m.id}`} transition={transitions.shared} className={cn('depth-card p-surface flex flex-col gap-5 rounded-lg', m.relevant === false && 'border-dashed bg-subtle shadow-none')}>
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: 0.08 }} className="flex flex-col gap-5">
                    <div className="flex flex-wrap items-start gap-3">
                      <IconTile icon={source.icon} active />
                      <div className="min-w-0 flex-1">
                        <Link to={drill.source(m.source)} className="rounded-sm font-semibold text-fg hover:text-accent-text">
                          {source.label}
                        </Link>
                        <p className="text-label text-fg-muted">
                          <time dateTime={mentionDate(m)}>{formatDateTime(mentionDate(m), tz)}</time>
                          {m.author && ` · ${m.author}`}
                        </p>
                      </div>
                      {can('mentions.write') && (
                        <Button variant={bookmarked ? 'soft' : 'secondary'} size="sm" icon={Bookmark} aria-pressed={bookmarked} className={cn(bookmarked && '[&_svg_path]:fill-current')} onClick={() => void bookmark.toggle(m, !bookmarked)}>
                          {bookmarked ? 'Bookmarked' : 'Bookmark'}
                        </Button>
                      )}
                    </div>
                    <h1 className="text-title break-words">{mentionTitle(m)}</h1>
                    <div className="flex flex-wrap gap-2">
                      <SentimentChip sentiment={m.sentiment} />
                      {m.topic && <Badge tone="info">{m.topic}</Badge>}
                      {foundBySearch(m.discovery_method) && (
                        <Badge icon={Search}>Found by search</Badge>
                      )}
                      {m.relevant === false && <Badge>Not relevant</Badge>}
                      {m.coverage === 'partial' && <Badge tone="warning">Partial coverage</Badge>}
                    </div>
                    {m.excerpt && <p className="max-w-prose break-words whitespace-pre-line text-fg-body">{m.excerpt}</p>}
                    <div className="border-t pt-3">
                      <ExternalLinkTo href={m.canonical_url}>Open original</ExternalLinkTo>
                      {!m.canonical_url && <p className="text-label text-fg-muted">No link to the original is available.</p>}
                    </div>
                  </motion.div>
                </motion.article>

                <Panel
                  title="Analysis"
                  description={m.analyzed_at ? `Analysed ${formatDateTime(m.analyzed_at, tz)}` : analysisLabel(m.analysis_status)}
                  action={
                    correct && (
                      <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(true)}>
                        Correct
                      </Button>
                    )
                  }
                >
                  {m.analysis_status !== 'analyzed' && !m.summary && (
                    <Banner tone={m.analysis_status === 'pending' ? 'loading' : 'neutral'} className="mb-5" title={analysisLabel(m.analysis_status)}>
                      {m.analysis_status === 'pending' ? 'Sentiment, topic and a summary will appear shortly.' : 'You can add the analysis yourself with Correct.'}
                      <Details text={m.analysis_error} />
                    </Banner>
                  )}
                  <dl className="grid gap-5 sm:grid-cols-2">
                    <Fact className="sm:col-span-2" label={<Label mention={m} field="summary" />}>
                      <span className="block max-w-prose font-normal whitespace-pre-line text-fg-body">{m.summary || 'No summary yet.'}</span>
                    </Fact>
                    <Fact label={<Label mention={m} field="sentiment" />}>
                      <SentimentChip sentiment={m.sentiment} />
                    </Fact>
                    <Fact label={<Label mention={m} field="topic" />}>{m.topic ? <TextLink to={drill.topic(m.topic)}>{m.topic}</TextLink> : 'None yet'}</Fact>
                    <Fact label={<Label mention={m} field="language" />}>{languageLabel(m.language)}</Fact>
                    <Fact label={<Label mention={m} field="relevant" />}>{m.relevant === null ? 'Not decided yet' : m.relevant ? 'Relevant' : 'Not relevant'}</Fact>
                    <Fact className="sm:col-span-2" label="People, places and organisations">
                      {m.entities.length ? (
                        <ul className="flex flex-wrap gap-2">
                          {m.entities.map((e) => (
                            <li key={e}>
                              <Link to={mentionsLink({ q: e.slice(0, 200) })} className="inline-flex min-h-8 items-center rounded-full border px-3 text-label hover:border-accent hover:text-accent-text">
                                {e}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        'None found'
                      )}
                    </Fact>
                  </dl>
                </Panel>

                <Panel title="Correction history" icon={History}>
                  {query.isPlaceholderData ? (
                    <Skeleton className="h-16" />
                  ) : (
                    <Timeline
                      empty={<EmptyState compact icon={History} title="No corrections" description="Changes your team makes to the analysis are recorded here." action={correct && <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>Make a correction</Button>} />}
                      items={m.corrections.map((c) => {
                        const who = members.data?.find((x) => x.user_id === c.user_id)?.full_name;
                        return {
                          id: c.id,
                          icon: Pencil,
                          tone: 'info' as const,
                          title: `${fieldLabels[c.field] ?? humanise(c.field)} changed`,
                          time: formatDateTime(c.created_at, tz),
                          dateTime: c.created_at,
                          description: (
                            <>
                              <p className="break-words">
                                <span className="text-fg-muted line-through">{correctionValue(c.field, c.previous_value)}</span>
                                <span aria-hidden="true"> → </span>
                                <span className="sr-only"> changed to </span>
                                <span className="text-fg">{correctionValue(c.field, c.new_value)}</span>
                              </p>
                              {who && <p className="text-label text-fg-muted">By {who}</p>}
                            </>
                          ),
                        };
                      })}
                    />
                  )}
                </Panel>
              </div>

              <div className="flex min-w-0 flex-col gap-5">
                <Panel title="Tags">
                  <TagsField key={m.id} mention={m} />
                </Panel>
                <Panel title="Record">
                  <dl className="flex flex-col gap-4">
                    <Fact label="Found through">{foundBySearch(m.discovery_method) ? 'Found by search' : discoveryLabel(m.discovery_method)}</Fact>
                    <Fact label="Coverage">{m.coverage === 'partial' ? 'Partial' : 'Full'}</Fact>
                    <Fact label="Country">{m.country_code ?? 'Unknown'}</Fact>
                    <Fact label="Published">{m.published_at ? formatDateTime(m.published_at, tz) : 'Unknown'}</Fact>
                    <Fact label="Collected">{formatDateTime(m.created_at, tz)}</Fact>
                  </dl>
                </Panel>
              </div>
              <Dialog open={editing} onOpenChange={setEditing} title="Correct this analysis" description="Your changes replace the automatic analysis and are kept in the history.">
                {editing && <CorrectionForm mention={m} onDone={() => setEditing(false)} />}
              </Dialog>
            </div>
          );
        }}
      </QueryState>
    </>
  );
}
