import { zodResolver } from '@hookform/resolvers/zod';
import type { Alert, AlertInput } from '@mdt/api';
import { Banner, Button, cn, Field, IconTile, Input, Stepper, Switch } from '@mdt/ui';
import { useEffect, useId, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useAction } from '../../api/actions';
import { useCan } from '../../permissions/gate';
import { alertKinds, alertRule, type AlertKind } from './alert-kinds';

const kinds: AlertKind[] = ['watched_word', 'negative_spike'];

const schema = z
  .object({
    kind: z.enum(['watched_word', 'negative_spike']),
    name: z.string().trim().min(2, 'Name needs at least 2 characters').max(120, 'Name can be up to 120 characters'),
    phrase: z.string().trim(),
    threshold: z.string().trim(),
    emailEnabled: z.boolean(),
    inAppEnabled: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'watched_word') {
      if (v.phrase.length < 2) ctx.addIssue({ code: 'custom', path: ['phrase'], message: 'The watched phrase needs at least 2 characters' });
      else if (v.phrase.length > 80) ctx.addIssue({ code: 'custom', path: ['phrase'], message: 'The watched phrase can be up to 80 characters' });
    } else if (!/^\d+$/.test(v.threshold) || Number(v.threshold) < 1 || Number(v.threshold) > 1000) {
      ctx.addIssue({ code: 'custom', path: ['threshold'], message: 'Enter a whole number from 1 to 1000' });
    }
  });
type Values = z.infer<typeof schema>;

const steps = [
  { id: 'kind', label: 'Type' },
  { id: 'rule', label: 'Rule' },
  { id: 'delivery', label: 'Delivery' },
];

export function AlertForm({ alert, onDone, onCancel }: { alert?: Alert; onDone: (a: Alert) => void; onCancel?: () => void }) {
  const canWrite = useCan()('alerts.write');
  const groupId = useId();
  const guided = !alert;
  const [step, setStep] = useState(0);
  const stepRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: alert?.kind ?? 'watched_word',
      name: alert?.name ?? '',
      phrase: alert?.kind === 'watched_word' ? (alert.phrase ?? '') : '',
      threshold: String(alert?.kind === 'negative_spike' ? (alert.threshold ?? 5) : 5),
      emailEnabled: alert?.email_enabled ?? true,
      inAppEnabled: alert?.in_app_enabled ?? true,
    },
  });
  const values = useWatch({ control: form.control });
  const kind: AlertKind = alert?.kind ?? values.kind ?? 'watched_word';
  const errors = form.formState.errors;

  const create = useAction('createAlert', { invalidates: ['alerts'], success: (a) => `Alert “${a.name}” created`, inline: true, onSuccess: (a) => onDone(a) });
  const update = useAction('updateAlert', { invalidates: ['alerts'], success: 'Alert updated', inline: true, onSuccess: (a) => onDone(a) });
  const pending = create.pending || update.pending;
  const failure = create.message ?? update.message;

  useEffect(() => {
    if (moved.current) stepRef.current?.focus();
  }, [step]);

  const goTo = (next: number) => {
    moved.current = true;
    setStep(next);
  };

  const advance = async () => {
    if (step === 0) return goTo(1);
    const ok = await form.trigger(['name', kind === 'watched_word' ? 'phrase' : 'threshold'], { shouldFocus: true });
    if (ok) goTo(2);
  };

  const save = form.handleSubmit(
    (v) => {
      if (!canWrite || pending) return;
      if (!alert) {
        const body: AlertInput = { name: v.name, kind: v.kind, emailEnabled: v.emailEnabled, inAppEnabled: v.inAppEnabled };
        if (v.kind === 'watched_word') body.phrase = v.phrase;
        else body.threshold = Number(v.threshold);
        void create.run({ body });
        return;
      }
      const body: Partial<Omit<AlertInput, 'kind'>> = {};
      if (v.name !== alert.name) body.name = v.name;
      if (alert.kind === 'watched_word' && v.phrase !== alert.phrase) body.phrase = v.phrase;
      if (alert.kind === 'negative_spike' && Number(v.threshold) !== alert.threshold) body.threshold = Number(v.threshold);
      if (v.emailEnabled !== alert.email_enabled) body.emailEnabled = v.emailEnabled;
      if (v.inAppEnabled !== alert.in_app_enabled) body.inAppEnabled = v.inAppEnabled;
      if (!Object.keys(body).length) return onDone(alert);
      void update.run({ id: alert.id, body });
    },
    () => {
      if (guided) goTo(1);
    },
  );

  const show = (index: number) => !guided || step === index;
  const preview = alertRule({ kind, phrase: values.phrase?.trim() ?? '', threshold: Number(values.threshold) || 5 });

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.stopPropagation();
        if (guided && step < 2) {
          e.preventDefault();
          void advance();
          return;
        }
        void save(e);
      }}
      className="flex flex-col gap-6"
    >
      {!canWrite && <Banner tone="neutral">Your role can view alerts but cannot change them.</Banner>}
      {guided && <Stepper steps={steps} current={step} onStepClick={pending ? undefined : goTo} />}
      {failure && <Banner tone="error">{failure}</Banner>}

      <div ref={stepRef} tabIndex={-1} className="outline-none">
        <fieldset disabled={!canWrite || pending} className="flex min-w-0 flex-col gap-5">
          {show(0) &&
            (alert ? (
              <div className="flex items-start gap-3 rounded-lg bg-subtle p-4">
                <IconTile icon={alertKinds[kind].icon} active />
                <div>
                  <p className="font-medium text-fg">{alertKinds[kind].label}</p>
                  <p className="text-label text-fg-soft">{alertKinds[kind].summary}</p>
                  <p className="mt-1 text-label text-fg-muted">The type cannot be changed. Create a new alert to use the other type.</p>
                </div>
              </div>
            ) : (
              <fieldset className="flex flex-col gap-3">
                <legend className="mb-3 text-label font-semibold text-fg">What should this alert watch for?</legend>
                {kinds.map((k) => (
                  <label key={k} className={cn('flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus', kind === k ? 'border-accent bg-tint' : 'border-border bg-card hover:bg-hover')}>
                    <input type="radio" name={`${groupId}-kind`} value={k} checked={kind === k} onChange={() => form.setValue('kind', k)} className="mt-1 size-4 shrink-0 accent-accent" />
                    <IconTile icon={alertKinds[k].icon} active={kind === k} />
                    <span className="min-w-0">
                      <span className="block font-medium text-fg">{alertKinds[k].label}</span>
                      <span className="block text-label text-fg-soft">{alertKinds[k].summary}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}

          {show(1) && (
            <>
              <Field label="Alert name" required error={errors.name?.message}>
                <Input maxLength={120} autoComplete="off" placeholder={kind === 'watched_word' ? 'Product recall' : 'Rising complaints'} {...form.register('name')} />
              </Field>
              {kind === 'watched_word' ? (
                <Field label="Watched word or phrase" required error={errors.phrase?.message} hint="You will be told once for each mention from the last 2 days that contains this.">
                  <Input key="phrase" maxLength={80} autoComplete="off" placeholder="recall" {...form.register('phrase')} />
                </Field>
              ) : (
                <Field label="Threshold" required error={errors.threshold?.message} hint="Number of negative mentions in 24 hours, from 1 to 1000. It must also be higher than the previous 24 hours.">
                  <Input key="threshold" type="number" inputMode="numeric" min={1} max={1000} step={1} className="max-w-40" {...form.register('threshold')} />
                </Field>
              )}
            </>
          )}

          {show(2) && (
            <div className="flex flex-col gap-4">
              <Controller control={form.control} name="emailEnabled" render={({ field }) => <Switch label="Email" description="Sent to workspace owners and admins." checked={field.value} onCheckedChange={field.onChange} disabled={!canWrite || pending} />} />
              <Controller control={form.control} name="inAppEnabled" render={({ field }) => <Switch label="In-app notification" description="Shown in the notification bell for the workspace." checked={field.value} onCheckedChange={field.onChange} disabled={!canWrite || pending} />} />
              {!values.emailEnabled && !values.inAppEnabled && <Banner tone="warning">Both delivery options are off, so nobody will be notified by email or in the app.</Banner>}
              {guided && (
                <div className="rounded-lg bg-subtle p-4">
                  <p className="eyebrow mb-1">Summary</p>
                  <p className="font-medium break-words text-fg">{values.name?.trim()}</p>
                  <p className="text-label break-words text-fg-soft">{preview}</p>
                </div>
              )}
            </div>
          )}
        </fieldset>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        {guided && step > 0 ? (
          <Button variant="secondary" onClick={() => goTo(step - 1)} disabled={pending}>
            Back
          </Button>
        ) : (
          onCancel && (
            <Button variant="secondary" onClick={onCancel} disabled={pending}>
              Cancel
            </Button>
          )
        )}
        <Button type="submit" loading={pending} disabled={!canWrite}>
          {guided && step < 2 ? 'Continue' : alert ? 'Save changes' : 'Create alert'}
        </Button>
      </div>
    </form>
  );
}
