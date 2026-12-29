import { bodies, platformEndpoints, type BodyName, type PlatformArgs, type PlatformBody, type PlatformEndpoint, type PlatformResponse } from '@mdt/api/platform';
import { Banner, Button, Chip, cn, ConfirmDialog, Dialog, ErrorText, Field, Input, PasswordInput, Select, Switch, Textarea, type Option } from '@mdt/ui';
import { Mail } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type DefaultValues, type UseFormReturn } from 'react-hook-form';
import { useAction } from '../api/hooks';
import { isoToLagosInput, koboToNaira, lagosInputToIso, nairaToKobo } from '../lib/format';
import { OrganizationPicker, UserPicker } from './pickers';

export type FormValue = string | boolean | string[];
export type Values = Record<string, FormValue>;

export interface FieldSpec {
  name: string;
  label: string;
  kind?: 'text' | 'email' | 'url' | 'textarea' | 'int' | 'money' | 'select' | 'switch' | 'datetime' | 'month' | 'multi' | 'org' | 'user' | 'password' | 'tri';
  options?: Option[];
  hint?: string;
  optional?: boolean;
  /** Send null when left empty. */
  nullable?: boolean;
  /** Keep an empty string, for clearing a text setting. */
  keepEmpty?: boolean;
  /** Always send, even in changed-only forms. */
  always?: boolean;
  initial?: unknown;
  placeholder?: string;
  wide?: boolean;
  loading?: boolean;
  show?: (values: Values) => boolean;
  /** The body key this input feeds when it differs from `name`. */
  maps?: string;
}

export const reasonField: FieldSpec = { name: 'reason', label: 'Reason', kind: 'textarea', hint: '3 to 300 characters. Kept in the audit log.', always: true, wide: true };

export function initialValue(f: FieldSpec): FormValue {
  const v = f.initial;
  switch (f.kind) {
    case 'switch':
      return Boolean(v);
    case 'multi':
      return Array.isArray(v) ? (v as string[]) : [];
    case 'money':
      return typeof v === 'number' ? String(koboToNaira(v)) : '';
    case 'datetime':
      return isoToLagosInput(typeof v === 'string' ? v : null);
    case 'tri':
      return v === true ? 'true' : v === false ? 'false' : '';
    default:
      return v === null || v === undefined ? '' : String(v);
  }
}

export function parseValue(f: FieldSpec, raw: FormValue | undefined): unknown {
  if (f.kind === 'switch') return Boolean(raw);
  if (f.kind === 'multi') return Array.isArray(raw) ? raw : [];
  const text = typeof raw === 'string' ? (f.kind === 'password' ? raw : raw.trim()) : '';
  if (!text) return f.nullable ? null : f.keepEmpty ? '' : undefined;
  switch (f.kind) {
    case 'int':
      return Number(text);
    case 'money':
      return nairaToKobo(Number(text.replace(/,/g, '')));
    case 'datetime':
      return lagosInputToIso(text) ?? text;
    case 'tri':
      return text === 'true';
    default:
      return text;
  }
}

const same = (a: FormValue | undefined, b: FormValue | undefined) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');

/** Builds a request body from form values. */
export function buildBody(fields: FieldSpec[], values: Values, changedOnly = false, base: Record<string, unknown> = {}): Record<string, unknown> {
  const body: Record<string, unknown> = { ...base };
  for (const f of fields) {
    if (f.show && !f.show(values)) continue;
    if (changedOnly && !f.always && same(values[f.name], initialValue(f))) continue;
    const value = parseValue(f, values[f.name]);
    if (value !== undefined) body[f.name] = value;
  }
  return body;
}

function moneyMessage(message: string, value: unknown) {
  const match = /Use ([\d,]+) or (more|less)/.exec(message);
  if (!match) return typeof value === 'number' && Number.isNaN(value) ? 'Enter an amount' : message;
  const naira = Number(match[1]!.replace(/,/g, '')) / 100;
  return `Enter ₦${naira.toLocaleString('en-NG')} or ${match[2]}`;
}

/** Validates a body and maps issues onto the form's fields. */
export function checkBody(name: BodyName, body: Record<string, unknown>, fields: FieldSpec[], values?: Values) {
  const parsed = bodies[name].safeParse(body);
  if (parsed.success) return { ok: true as const, body: parsed.data as Record<string, unknown> };
  const errors: Record<string, string> = {};
  const general: string[] = [];
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '');
    const field = fields.find((f) => (f.maps ?? f.name) === key && (!values || !f.show || f.show(values)));
    if (!field) {
      general.push(issue.message);
      continue;
    }
    if (errors[field.name]) continue;
    const value = body[key];
    errors[field.name] = value === undefined ? (['select', 'org', 'user'].includes(field.kind ?? '') ? 'Choose an option' : 'This is required') : field.kind === 'money' ? moneyMessage(issue.message, value) : issue.message;
  }
  return { ok: false as const, errors, general: general.join('. ') };
}

export function FormFields({ fields, form, disabled }: { fields: FieldSpec[]; form: UseFormReturn<Values>; disabled?: boolean }) {
  const values = useWatch({ control: form.control }) as Values;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        if (f.show && !f.show(values)) return null;
        const error = form.formState.errors[f.name]?.message as string | undefined;
        const wide = f.wide ?? ['textarea', 'multi', 'switch'].includes(f.kind ?? '');
        const span = cn(wide && 'sm:col-span-2');
        if (f.kind === 'switch') {
          return (
            <Controller key={f.name} control={form.control} name={f.name} render={({ field }) => <Switch className={span} label={f.label} description={f.hint} checked={Boolean(field.value)} onCheckedChange={field.onChange} disabled={disabled} error={error} />} />
          );
        }
        if (f.kind === 'multi') {
          return (
            <Controller
              key={f.name}
              control={form.control}
              name={f.name}
              render={({ field }) => {
                const list = (field.value as string[] | undefined) ?? [];
                return (
                  <fieldset className={cn('flex flex-col gap-2', span)} disabled={disabled}>
                    <legend className="mb-2 text-label font-semibold text-fg">{f.label}</legend>
                    <div className="flex flex-wrap gap-2">
                      {f.options?.map((o) => (
                        <Chip key={o.value} icon={o.icon} selected={list.includes(o.value)} disabled={disabled} onClick={() => field.onChange(list.includes(o.value) ? list.filter((v) => v !== o.value) : [...list, o.value])}>
                          {o.label}
                        </Chip>
                      ))}
                    </div>
                    {f.hint && <p className="text-label text-fg-muted">{f.hint}</p>}
                    {error && <ErrorText>{error}</ErrorText>}
                  </fieldset>
                );
              }}
            />
          );
        }
        const hint = f.kind === 'datetime' ? [f.hint, 'Lagos time'].filter(Boolean).join(' · ') : f.hint;
        const control = (() => {
          switch (f.kind) {
            case 'select':
            case 'tri': {
              const list = f.kind === 'tri' ? [{ value: 'true', label: 'On' }, { value: 'false', label: 'Off' }] : (f.options ?? []);
              return (
                <Controller
                  control={form.control}
                  name={f.name}
                  render={({ field }) => (
                    <Select
                      value={(field.value as string) || (f.optional && f.kind === 'select' ? '__none' : undefined)}
                      onValueChange={(v) => field.onChange(v === '__none' ? '' : v)}
                      options={f.optional && f.kind === 'select' ? [{ value: '__none', label: f.placeholder ?? 'None' }, ...list] : list}
                      placeholder={f.placeholder}
                      loading={f.loading}
                      disabled={disabled}
                    />
                  )}
                />
              );
            }
            case 'org':
              return <Controller control={form.control} name={f.name} render={({ field }) => <OrganizationPicker value={(field.value as string) || undefined} onChange={(v) => field.onChange(v ?? '')} clearable={f.optional} disabled={disabled} />} />;
            case 'user':
              return <Controller control={form.control} name={f.name} render={({ field }) => <UserPicker activeOnly value={(field.value as string) || undefined} onChange={(v) => field.onChange(v ?? '')} clearable={f.optional} disabled={disabled} />} />;
            case 'textarea':
              return <Textarea rows={3} className="min-h-20" placeholder={f.placeholder} disabled={disabled} {...form.register(f.name)} />;
            case 'password':
              return <PasswordInput autoComplete="new-password" disabled={disabled} {...form.register(f.name)} />;
            default: {
              const type = f.kind === 'int' ? 'number' : f.kind === 'datetime' ? 'datetime-local' : f.kind === 'month' ? 'month' : f.kind === 'email' ? 'email' : f.kind === 'url' ? 'url' : 'text';
              return <Input type={type} inputMode={f.kind === 'money' ? 'decimal' : f.kind === 'int' ? 'numeric' : undefined} step={f.kind === 'int' ? 1 : undefined} placeholder={f.placeholder ?? (f.kind === 'month' ? 'YYYY-MM' : undefined)} disabled={disabled} {...form.register(f.name)} />;
            }
          }
        })();
        return (
          <Field key={f.name} className={span} label={f.kind === 'money' ? `${f.label} (₦)` : f.label} hint={hint} error={error} optional={f.optional}>
            {control}
          </Field>
        );
      })}
    </div>
  );
}

export function useBodyForm(fields: FieldSpec[]) {
  return useForm<Values>({ defaultValues: Object.fromEntries(fields.map((f) => [f.name, initialValue(f)])) as DefaultValues<Values> });
}

export function validateInto(form: UseFormReturn<Values>, name: BodyName, fields: FieldSpec[], body: Record<string, unknown>) {
  form.clearErrors();
  const result = checkBody(name, body, fields, form.getValues());
  if (!result.ok) {
    Object.entries(result.errors).forEach(([key, message], i) => form.setError(key, { message }, { shouldFocus: i === 0 }));
  }
  return result;
}

export function EmailNotice({ children = 'The customer is emailed automatically.' }: { children?: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md bg-info-surface p-3 text-label text-fg">
      <Mail aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-info" />
      <span>{children}</span>
    </p>
  );
}

export interface ActionDialogProps<K extends PlatformEndpoint> {
  endpoint: K;
  id?: string;
  sub?: string;
  /** Resolves the second path segment just before sending. */
  resolveSub?: () => Promise<string>;
  title: string;
  description?: ReactNode;
  fields?: FieldSpec[];
  base?: Record<string, unknown>;
  changedOnly?: boolean;
  transform?: (body: Record<string, unknown>, values: Values) => Record<string, unknown>;
  submit: string;
  success?: string | ((data: PlatformResponse<K>) => string | undefined);
  invalidates?: PlatformEndpoint[];
  destructive?: boolean;
  emails?: boolean | string;
  warning?: ReactNode | ((values: Values) => ReactNode);
  /** Requires typing this value before submitting. */
  confirmText?: string;
  onDone?: (data: PlatformResponse<K>, body: Record<string, unknown>) => void;
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg';
  extra?: (form: UseFormReturn<Values>) => ReactNode;
}

/** One dialog for every confirmed or form-based admin write. */
export function ActionDialog<K extends PlatformEndpoint>(p: ActionDialogProps<K>) {
  const formId = useId();
  const fields = p.fields ?? [];
  const form = useBodyForm(fields);
  const values = useWatch({ control: form.control }) as Values;
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string>();
  const [resolving, setResolving] = useState(false);
  const sent = useRef<Record<string, unknown>>({});
  const action = useAction(p.endpoint, { inline: true, invalidates: p.invalidates, success: p.success, onSuccess: (data) => p.onDone?.(data, sent.current) });
  const pending = action.pending || resolving;
  const bodyName = platformEndpoints[p.endpoint].body as BodyName | undefined;
  const blocked = p.confirmText !== undefined && typed !== p.confirmText;

  const submit = async () => {
    if (pending || blocked) return;
    setProblem(undefined);
    let body: Record<string, unknown> | undefined;
    if (bodyName) {
      const current = form.getValues();
      body = buildBody(fields, current, p.changedOnly, { ...p.base, ...(p.confirmText !== undefined ? { confirm: typed } : {}) });
      if (p.transform) body = p.transform(body, current);
      const checked = validateInto(form, bodyName, fields, body);
      if (!checked.ok) {
        setProblem(checked.general || undefined);
        return;
      }
      if (p.changedOnly && !Object.keys(body).some((k) => !fields.find((f) => f.name === k)?.always)) {
        setProblem('Nothing has changed.');
        return;
      }
    }
    sent.current = body ?? {};
    let sub = p.sub;
    if (p.resolveSub) {
      setResolving(true);
      try {
        sub = await p.resolveSub();
      } catch (err) {
        setProblem(err instanceof Error ? err.message : 'Something went wrong.');
        return;
      } finally {
        setResolving(false);
      }
    }
    const ok = await action.run({ id: p.id, sub, body: body as PlatformBody<K> } as PlatformArgs<K>);
    if (ok) p.onClose();
  };

  const warning = typeof p.warning === 'function' ? p.warning(values) : p.warning;
  const notes = (
    <>
      {warning && <Banner tone="warning">{warning}</Banner>}
      {p.emails && <EmailNotice>{typeof p.emails === 'string' ? p.emails : undefined}</EmailNotice>}
    </>
  );
  const error = problem ?? action.message;

  if (!fields.length && p.confirmText === undefined && !p.extra) {
    return (
      <ConfirmDialog open onOpenChange={(o) => !o && !pending && p.onClose()} title={p.title} description={p.description ?? ''} confirmLabel={p.submit} destructive={p.destructive ?? false} loading={pending} error={error} onConfirm={submit}>
        {(warning || p.emails) && <div className="flex flex-col gap-3">{notes}</div>}
      </ConfirmDialog>
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && !pending && p.onClose()}
      title={p.title}
      description={p.description}
      error={error}
      size={p.size ?? (fields.length > 6 ? 'lg' : 'md')}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={p.onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant={p.destructive ? 'danger' : 'primary'} loading={pending} disabled={blocked}>
            {p.submit}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {notes}
        {p.confirmText !== undefined && (
          <Field label={<>Type <code className="rounded-sm bg-subtle px-1 font-mono">{p.confirmText}</code> to confirm</>}>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} disabled={pending} />
          </Field>
        )}
        <FormFields fields={fields} form={form} disabled={pending} />
        {p.extra?.(form)}
      </form>
    </Dialog>
  );
}

/** Holds the one action dialog a screen has open. */
export function useDialog() {
  const [spec, setSpec] = useState<Omit<ActionDialogProps<PlatformEndpoint>, 'onClose'> | null>(null);
  const open = <K extends PlatformEndpoint>(next: Omit<ActionDialogProps<K>, 'onClose'>) => setSpec(next as unknown as Omit<ActionDialogProps<PlatformEndpoint>, 'onClose'>);
  return { open, element: spec ? <ActionDialog {...spec} onClose={() => setSpec(null)} /> : null };
}
