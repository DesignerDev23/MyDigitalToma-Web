import { zodResolver } from '@hookform/resolvers/zod';
import type { Competitor, CompetitorInput } from '@mdt/api';
import { Banner, Button, Chip, Field, Input } from '@mdt/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useAction } from '../../api/actions';
import { PausedNote } from '../../components/kit';
import { normaliseUrl } from '../../lib/labels';
import { useCan, useMonitoringPaused } from '../../permissions/gate';

const MAX_PHRASES = 8;
const phraseRule = z.string().trim().min(2, 'Each phrase needs at least 2 characters').max(80, 'Each phrase can be up to 80 characters');

const schema = z.object({
  name: z.string().trim().min(2, 'Name needs at least 2 characters').max(80, 'Name can be up to 80 characters'),
  phrases: z.array(phraseRule).max(MAX_PHRASES, `Use up to ${MAX_PHRASES} phrases`),
  website: z
    .string()
    .trim()
    .max(300, 'Website can be up to 300 characters')
    .refine((v) => !v || !!normaliseUrl(v), 'Enter a web address, such as example.com')
    .refine((v) => !v || (normaliseUrl(v)?.length ?? 0) <= 300, 'Website can be up to 300 characters'),
});
type Values = z.infer<typeof schema>;

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function CompetitorForm({ competitor, onDone, onCancel }: { competitor?: Competitor; onDone: (c: Competitor) => void; onCancel?: () => void }) {
  const canWrite = useCan()('keywords.write');
  const paused = useMonitoringPaused();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: competitor?.name ?? '', phrases: competitor?.phrases ?? [], website: competitor?.website ?? '' },
  });
  const [draft, setDraft] = useState('');
  const phrases = useWatch({ control: form.control, name: 'phrases' });
  const errors = form.formState.errors;

  const create = useAction('createCompetitor', { invalidates: ['competitors', 'comparison'], success: (c) => `${c.name} added`, inline: true, onSuccess: (c) => onDone(c) });
  const update = useAction('updateCompetitor', { invalidates: ['competitors', 'comparison'], success: 'Competitor updated', inline: true, onSuccess: (c) => onDone(c) });
  const pending = create.pending || update.pending;
  const failure = create.message ?? update.message;
  const locked = !canWrite || paused;

  /** Folds the typed phrase into the list, or returns null when it is invalid. */
  const withDraft = (list: string[]): string[] | null => {
    const text = draft.trim();
    if (!text) return list;
    const parsed = phraseRule.safeParse(text);
    if (!parsed.success) {
      form.setError('phrases', { message: parsed.error.issues[0]?.message });
      return null;
    }
    if (list.some((p) => p.toLowerCase() === text.toLowerCase())) return list;
    if (list.length >= MAX_PHRASES) {
      form.setError('phrases', { message: `Use up to ${MAX_PHRASES} phrases` });
      return null;
    }
    return [...list, text];
  };

  const setPhrases = (next: string[]) => {
    form.clearErrors('phrases');
    form.setValue('phrases', next, { shouldDirty: true });
  };

  const addDraft = () => {
    const next = withDraft(phrases);
    if (!next) return;
    setPhrases(next);
    setDraft('');
  };

  const submit = form.handleSubmit((v) => {
    if (locked || pending) return;
    const list = withDraft(v.phrases);
    if (!list) return;
    setPhrases(list);
    setDraft('');
    const website = v.website ? normaliseUrl(v.website) : null;

    if (!competitor) {
      const body: CompetitorInput = { name: v.name };
      if (list.length) body.phrases = list;
      if (website) body.website = website;
      void create.run({ body });
      return;
    }

    if (!list.length) return form.setError('phrases', { message: 'Keep at least one phrase to search for' });
    const body: Partial<CompetitorInput> = {};
    if (v.name !== competitor.name) body.name = v.name;
    if (!sameList(list, competitor.phrases)) body.phrases = list;
    const before = competitor.website ? (normaliseUrl(competitor.website) ?? competitor.website) : null;
    if (website !== before) body.website = website;
    if (!Object.keys(body).length) return onDone(competitor);
    void update.run({ id: competitor.id, body });
  });

  const phraseError = errors.phrases?.message ?? errors.phrases?.root?.message ?? (Array.isArray(errors.phrases) ? errors.phrases.find(Boolean)?.message : undefined);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.stopPropagation();
        void submit(e);
      }}
      className="flex flex-col gap-5"
    >
      {paused && <PausedNote>Competitor changes are off while monitoring is paused.</PausedNote>}
      {!canWrite && <Banner tone="neutral">Your role can view competitors but cannot change them.</Banner>}
      {failure && <Banner tone="error">{failure}</Banner>}
      <fieldset disabled={locked || pending} className="flex min-w-0 flex-col gap-5">
        <Field label="Competitor name" required error={errors.name?.message}>
          <Input maxLength={80} autoComplete="off" placeholder="Brand or company" {...form.register('name')} />
        </Field>
        <Field
          label="Search phrases"
          optional={!competitor}
          required={!!competitor}
          error={phraseError}
          hint={competitor ? `Up to ${MAX_PHRASES} names, products or handles to search for.` : `Up to ${MAX_PHRASES} names, products or handles. Leave empty to search for the competitor name.`}
        >
          <div className="flex gap-2">
            <Input
              value={draft}
              maxLength={80}
              autoComplete="off"
              placeholder="Type a phrase"
              onChange={(e) => {
                setDraft(e.target.value);
                if (phraseError) form.clearErrors('phrases');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addDraft();
                }
              }}
            />
            <Button variant="secondary" icon={Plus} onClick={addDraft} disabled={!draft.trim()} aria-label="Add phrase">
              Add
            </Button>
          </div>
          {phrases.length > 0 && (
            <ul aria-label="Search phrases" className="flex flex-wrap gap-2">
              {phrases.map((p) => (
                <li key={p} className="max-w-full">
                  <Chip selected disabled={locked || pending} onRemove={() => setPhrases(phrases.filter((x) => x !== p))} className="max-w-full break-all">
                    {p}
                  </Chip>
                </li>
              ))}
            </ul>
          )}
        </Field>
        <Field label="Website" optional error={errors.website?.message}>
          <Input type="url" inputMode="url" maxLength={300} autoComplete="off" placeholder="https://example.com" {...form.register('website')} />
        </Field>
      </fieldset>
      {!competitor && <p className="text-label text-fg-muted">Mentions found for competitors count towards your monthly mention allowance.</p>}
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={pending} disabled={locked}>
          {competitor ? 'Save changes' : 'Add competitor'}
        </Button>
      </div>
    </form>
  );
}
