import { zodResolver } from '@hookform/resolvers/zod';
import { isApiError, type Keyword, type KeywordInput } from '@mdt/api';
import { Badge, Banner, Button, cn, Dialog, Dropdown, EmptyState, Field, Icon, IconButton, Input, Select, Switch, UsageMeter, usageTone } from '@mdt/ui';
import { Ban, ChevronDown, Ellipsis, Hash, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAction, useUsage } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { Confirm, ListLoading, TextLink, useConfirm } from '../../components/kit';
import { QueryState } from '../../components/states';
import { errorMessage } from '../../lib/errors';
import { languageLabel, languageOptions } from '../../lib/labels';
import { useCan } from '../../permissions/gate';

type Kind = Keyword['kind'];

const schema = z.object({
  phrase: z.string().trim().min(2, 'Use at least 2 characters').max(120, 'Use 120 characters or fewer'),
  exactPhrase: z.boolean(),
  language: z.string(),
  countryCode: z
    .string()
    .trim()
    .refine((v) => !v || /^[A-Za-z]{2}$/.test(v), 'Use a two-letter country code, such as NG'),
});
type Values = z.infer<typeof schema>;

export const isDuplicate = (list: Keyword[], phrase: string, ignoreId?: string) => list.some((k) => k.id !== ignoreId && k.phrase.trim().toLowerCase() === phrase.trim().toLowerCase());

const describe = (error: unknown) => (isApiError(error) && error.status >= 500 ? 'We could not save this word. It may already be in your list.' : errorMessage(error));

function KeywordForm({ keyword, list, onDone }: { keyword: Keyword; list: Keyword[]; onDone: () => void }) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { phrase: keyword.phrase, exactPhrase: keyword.exact_phrase, language: keyword.language ?? '', countryCode: keyword.country_code ?? '' },
  });
  const save = useAction('updateKeyword', { invalidates: ['keywords'], success: 'Word updated', inline: true, describe, onSuccess: onDone });
  const errors = form.formState.errors;
  const langs = languageOptions.filter((o) => o.value !== 'other');
  const submit = form.handleSubmit((v) => {
    if (isDuplicate(list, v.phrase, keyword.id)) return form.setError('phrase', { message: 'This word is already in your list' });
    const body: Partial<Omit<KeywordInput, 'kind'>> = {};
    if (v.phrase !== keyword.phrase) body.phrase = v.phrase;
    if (v.exactPhrase !== keyword.exact_phrase) body.exactPhrase = v.exactPhrase;
    if (v.language && v.language !== keyword.language) body.language = v.language;
    const country = v.countryCode.toUpperCase();
    if (country && country !== keyword.country_code) body.countryCode = country;
    if (!Object.keys(body).length) return onDone();
    void save.run({ id: keyword.id, body });
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {save.message && <Banner tone="error">{save.message}</Banner>}
      <Field label="Word or phrase" error={errors.phrase?.message}>
        <Input maxLength={120} {...form.register('phrase')} />
      </Field>
      <Controller control={form.control} name="exactPhrase" render={({ field }) => <Switch label="Match the exact phrase" description="Turn off to also find the words in a different order." checked={field.value} onCheckedChange={field.onChange} />} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Language" optional hint="English is used when none is set.">
          <Controller control={form.control} name="language" render={({ field }) => <Select value={field.value || undefined} onValueChange={field.onChange} options={langs} placeholder="English" />} />
        </Field>
        <Field label="Country code" optional hint="NG is used when none is set." error={errors.countryCode?.message}>
          <Input maxLength={2} placeholder="NG" className="uppercase" {...form.register('countryCode')} />
        </Field>
      </div>
      <p className="text-label text-fg-muted">To move a word between Track and Exclude, delete it and add it to the other list.</p>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.pending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

function AddKeyword({ kind, list, full }: { kind: Kind; list: Keyword[]; full: boolean }) {
  const [advanced, setAdvanced] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { phrase: '', exactPhrase: true, language: '', countryCode: '' } });
  const create = useAction('createKeyword', {
    invalidates: ['keywords'],
    success: (k) => (kind === 'include' ? `Tracking “${k.phrase}”` : `Excluding “${k.phrase}”`),
    inline: true,
    describe,
    onSuccess: () => form.reset(),
  });
  const errors = form.formState.errors;
  const label = kind === 'include' ? 'Word to track' : 'Word to exclude';
  const submit = form.handleSubmit((v) => {
    if (isDuplicate(list, v.phrase)) return form.setError('phrase', { message: 'This word is already in your list' });
    void create.run({
      body: {
        phrase: v.phrase,
        kind,
        exactPhrase: v.exactPhrase,
        language: v.language || undefined,
        countryCode: v.countryCode ? v.countryCode.toUpperCase() : undefined,
      },
    });
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      <Field label={label} error={errors.phrase?.message ?? create.message}>
        <div className="flex gap-2">
          <Input maxLength={120} disabled={full} placeholder={kind === 'include' ? 'Your brand or product' : 'An unrelated meaning'} {...form.register('phrase')} />
          <Button type="submit" icon={Plus} variant={kind === 'include' ? 'primary' : 'secondary'} loading={create.pending} disabled={full} aria-label={kind === 'include' ? 'Add tracked word' : 'Add excluded word'}>
            Add
          </Button>
        </div>
      </Field>
      <button type="button" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)} className="inline-flex min-h-8 items-center gap-1 self-start rounded-sm text-label font-medium text-fg-soft hover:text-fg">
        Advanced options
        <Icon icon={ChevronDown} size={14} className={cn('transition-transform', advanced && 'rotate-180')} />
      </button>
      {advanced && (
        <div className="flex flex-col gap-4 rounded-md bg-subtle p-4">
          <Controller control={form.control} name="exactPhrase" render={({ field }) => <Switch label="Match the exact phrase" checked={field.value} onCheckedChange={field.onChange} />} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Language" optional>
              <Controller control={form.control} name="language" render={({ field }) => <Select value={field.value || undefined} onValueChange={field.onChange} options={languageOptions.filter((o) => o.value !== 'other')} placeholder="English" />} />
            </Field>
            <Field label="Country code" optional error={errors.countryCode?.message}>
              <Input maxLength={2} placeholder="NG" className="uppercase" {...form.register('countryCode')} />
            </Field>
          </div>
          <p className="text-label text-fg-muted">Searches use the first language and country found in your list. English and Nigeria are the defaults.</p>
        </div>
      )}
    </form>
  );
}

export function KeywordManager({ compact }: { compact?: boolean }) {
  const keywords = useEndpoint('keywords');
  const usage = useUsage();
  const write = useCan()('keywords.write');
  const [editing, setEditing] = useState<Keyword | null>(null);
  const confirm = useConfirm<Keyword>();
  const remove = useAction('deleteKeyword', { invalidates: ['keywords'], success: 'Word deleted', inline: true });

  return (
    <QueryState query={keywords} skeleton={<ListLoading label="Loading keywords" />}>
      {(list) => {
        const tracked = list.filter((k) => k.kind === 'include');
        const limit = usage.data?.limits.search_words;
        const full = limit !== undefined && tracked.length >= limit;
        return (
          <div className="flex flex-col gap-5">
            <div className={cn(!compact && 'depth-card p-surface rounded-lg')}>
              <UsageMeter
                label="Tracked search words"
                used={tracked.length}
                limit={limit ?? 0}
                loading={usage.isPending}
                error={usage.error && !usage.data ? 'Your limit did not load' : undefined}
                action={limit !== undefined && usageTone(tracked.length, limit) !== 'ok' ? <TextLink to="/billing/addons">Get more</TextLink> : undefined}
              />
            </div>
            <div className={cn('grid gap-5', !compact && 'lg:grid-cols-2')}>
              {(['include', 'exclude'] as const).map((kind) => {
                const items = list.filter((k) => k.kind === kind);
                const track = kind === 'include';
                return (
                  <section key={kind} aria-labelledby={`kw-${kind}`} className={cn('flex min-w-0 flex-col gap-4', !compact && 'depth-card p-surface rounded-lg')}>
                    <div>
                      <h2 id={`kw-${kind}`} className="flex items-center gap-2 text-card-title">
                        <Icon icon={track ? Hash : Ban} size={18} className={track ? 'text-accent-text' : 'text-fg-muted'} />
                        {track ? 'Track' : 'Exclude'}
                        <span className="text-label font-normal text-fg-muted tabular">{items.length}</span>
                      </h2>
                      <p className="mt-1 text-label text-fg-muted">{track ? 'Mentions containing these words are collected.' : 'Mentions containing these words are left out. Excluded words do not use your limit.'}</p>
                    </div>
                    {write && <AddKeyword kind={kind} list={list} full={track && full} />}
                    {items.length ? (
                      <ul className="divide-y border-t">
                        {items.map((k) => (
                          <li key={k.id} className="py-row flex items-center gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium break-words text-fg">{k.phrase}</p>
                              <p className="mt-1 flex flex-wrap gap-1.5">
                                <Badge tone={track ? 'info' : 'pending'}>{k.exact_phrase ? 'Exact phrase' : 'Any order'}</Badge>
                                {k.language && <Badge>{languageLabel(k.language)}</Badge>}
                                {k.country_code && <Badge>{k.country_code}</Badge>}
                              </p>
                            </div>
                            {write && (
                              <Dropdown
                                trigger={<IconButton icon={Ellipsis} label={`Actions for ${k.phrase}`} />}
                                items={[
                                  { label: 'Edit', icon: Pencil, onSelect: () => setEditing(k) },
                                  {
                                    label: 'Delete',
                                    icon: Trash2,
                                    danger: true,
                                    onSelect: () => {
                                      remove.reset();
                                      confirm.ask(k);
                                    },
                                  },
                                ]}
                              />
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyState compact icon={track ? Hash : Ban} title={track ? 'No tracked words yet' : 'Nothing excluded'} description={write ? (track ? 'Add your brand name above to start collecting.' : 'Add a word above if unrelated coverage shows up.') : 'An owner, admin or analyst can add words.'} />
                    )}
                  </section>
                );
              })}
            </div>
            <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title="Edit word">
              {editing && <KeywordForm keyword={editing} list={list} onDone={() => setEditing(null)} />}
            </Dialog>
            <Confirm state={confirm} title={(k) => `Delete “${k.phrase}”?`} description={() => 'Future searches will stop using this word. Mentions already collected stay on record.'} onConfirm={(k) => remove.run({ id: k.id })} pending={remove.pending} error={remove.message} />
          </div>
        );
      }}
    </QueryState>
  );
}
