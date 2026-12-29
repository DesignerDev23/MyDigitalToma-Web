'use client';

import { Check, Circle, Eye, EyeOff, Search, Tag, X, type LucideIcon } from 'lucide-react';
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '../lib/cn';
import { Button, IconButton, type DemoState } from './button';
import { ErrorText, Icon, Spinner } from './icon';

interface FieldContextValue {
  id: string;
  describedBy?: string;
  invalid: boolean;
}
const FieldContext = createContext<FieldContextValue | null>(null);

export function useField() {
  return useContext(FieldContext);
}

export function useFieldProps(props: { id?: string; 'aria-describedby'?: string; invalid?: boolean }) {
  const field = useField();
  const own = useId();
  const invalid = props.invalid || field?.invalid || false;
  return {
    id: props.id ?? field?.id ?? own,
    'aria-describedby': [props['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined,
    'aria-invalid': invalid || undefined,
  };
}

export interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  required?: boolean;
  className?: string;
  children: ReactNode;
  action?: ReactNode;
}

export function Field({ label, hint, error, optional, required, className, children, action }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  return (
    <FieldContext.Provider value={{ id, describedBy, invalid: !!error }}>
      <div className={cn('flex min-w-0 flex-col gap-2', className)}>
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={id} className="text-label font-semibold text-fg">
            {label}
            {required && <span className="text-negative" aria-hidden="true"> *</span>}
            {optional && <span className="font-normal text-fg-muted"> (optional)</span>}
          </label>
          {action}
        </div>
        {children}
        {hint && (
          <p id={hintId} className="text-label text-fg-muted">
            {hint}
          </p>
        )}
        {error && <ErrorText id={errorId}>{error}</ErrorText>}
      </div>
    </FieldContext.Provider>
  );
}

export const controlClass = cn(
  'h-control w-full min-w-0 rounded-md border border-border-strong bg-card px-control text-body text-fg',
  'transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-fg-muted',
  'hover:border-fg-soft focus:border-accent focus:ring-4 focus:ring-accent/15 focus:outline-none',
  'disabled:bg-subtle disabled:text-fg-disabled disabled:border-border',
  'aria-invalid:border-negative aria-invalid:focus:ring-negative/15',
  'data-[demo=hover]:border-fg-soft data-[demo=focus]:border-accent data-[demo=focus]:ring-4 data-[demo=focus]:ring-accent/15',
);

export interface InputProps extends ComponentProps<'input'> {
  icon?: LucideIcon;
  invalid?: boolean;
  loading?: boolean;
  trailing?: ReactNode;
  demoState?: DemoState;
}

export function Input({ icon, invalid, loading, trailing, demoState, className, id, 'aria-describedby': describedBy, ...props }: InputProps) {
  const field = useFieldProps({ id, 'aria-describedby': describedBy, invalid });
  const input = (
    <input
      {...field}
      data-demo={demoState}
      aria-busy={loading || undefined}
      className={cn(controlClass, icon && 'pl-11', (trailing || loading) && 'pr-12', className)}
      {...props}
    />
  );
  if (!icon && !trailing && !loading) return input;
  return (
    <div className="relative w-full">
      {icon && <Icon icon={icon} size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-fg-muted" />}
      {input}
      <div className="absolute inset-y-0 right-0 flex items-center pr-1">
        {loading ? <Spinner className="px-3 text-accent-text" label="Loading" /> : trailing}
      </div>
    </div>
  );
}

export function SearchInput(props: InputProps) {
  return <Input type="search" icon={Search} aria-label={props['aria-label'] ?? 'Search'} {...props} />;
}

export function Textarea({
  className,
  invalid,
  id,
  'aria-describedby': describedBy,
  ...props
}: ComponentProps<'textarea'> & { invalid?: boolean }) {
  const field = useFieldProps({ id, 'aria-describedby': describedBy, invalid });
  return <textarea {...field} className={cn(controlClass, 'min-h-28 py-3 leading-relaxed', className)} {...props} />;
}

export function PasswordInput(props: InputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <IconButton
          icon={visible ? EyeOff : Eye}
          label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          size="sm"
          disabled={props.disabled}
          onClick={() => setVisible((v) => !v)}
        />
      }
    />
  );
}

export const passwordRules = [
  { id: 'length', label: '12 to 128 characters', test: (v: string) => v.length >= 12 && v.length <= 128 },
  { id: 'upper', label: 'One uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'One lowercase letter', test: (v: string) => /[a-z]/.test(v) },
  { id: 'number', label: 'One number', test: (v: string) => /[0-9]/.test(v) },
] as const;

export const isValidPassword = (value: string) => passwordRules.every((rule) => rule.test(value));

export function PasswordChecklist({ value, showErrors, className, id }: { value: string; showErrors?: boolean; className?: string; id?: string }) {
  const passed = passwordRules.filter((r) => r.test(value)).length;
  return (
    <div id={id} className={cn('flex flex-col gap-2', className)}>
      <div aria-hidden="true" className="grid grid-cols-4 gap-1">
        {passwordRules.map((rule, i) => (
          <span
            key={rule.id}
            className={cn(
              'h-1 rounded-full transition-colors',
              i < passed ? (passed === 4 ? 'bg-positive' : 'bg-accent') : 'bg-track',
            )}
          />
        ))}
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2" aria-label="Password requirements">
        {passwordRules.map((rule) => {
          const ok = rule.test(value);
          return (
            <li
              key={rule.id}
              className={cn('flex items-center gap-2 text-label', ok ? 'text-positive' : showErrors ? 'text-negative' : 'text-fg-muted')}
            >
              <Icon icon={ok ? Check : Circle} size={14} />
              {rule.label}
              <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  label?: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  autoFocus?: boolean;
}

export function OtpInput({ value, onChange, onComplete, length = 6, label = 'Verification code', disabled, loading, error, autoFocus }: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const id = useId();
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');
  const latest = useRef(value);
  latest.current = value;

  const commit = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, length);
    latest.current = clean;
    onChange(clean);
    refs.current[Math.min(clean.length, length - 1)]?.focus();
    if (clean.length === length) onComplete?.(clean);
  };

  const onDigit = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, '');
    if (!typed) return;
    commit(latest.current.slice(0, index) + typed);
  };

  const onKey = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const cut = digits[index] ? index : Math.max(0, index - 1);
      const kept = value.slice(0, cut);
      latest.current = kept;
      onChange(kept);
      refs.current[cut]?.focus();
    } else if (event.key === 'ArrowLeft') {
      refs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight') {
      refs.current[Math.min(index + 1, value.length)]?.focus();
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    commit(event.clipboardData.getData('text'));
  };

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label={label} aria-busy={loading || undefined} className="flex gap-2">
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(node) => {
              refs.current[i] = node;
            }}
            value={digit}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            pattern="[0-9]*"
            aria-label={`Digit ${i + 1} of ${length}`}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            disabled={disabled || loading}
            autoFocus={autoFocus && i === 0}
            onChange={(e) => onDigit(i, e.target.value.slice(digit ? 1 : 0) || e.target.value)}
            onKeyDown={(e) => onKey(i, e)}
            onPaste={onPaste}
            onFocus={(e) => {
              if (i > latest.current.length) refs.current[latest.current.length]?.focus();
              else e.target.select();
            }}
            className={cn(controlClass, 'h-14 max-w-12 min-w-0 flex-1 px-0 text-center font-display text-section tabular', digit && !error && 'border-accent bg-tint')}
          />
        ))}
      </div>
      {loading && (
        <p className="flex items-center gap-2 text-label text-fg-muted">
          <Spinner size={14} /> Checking code…
        </p>
      )}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

export interface TagEditorProps {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
  max?: number;
  maxLength?: number;
  minLength?: number;
  lowercase?: boolean;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  label?: string;
}

export function TagEditor({
  value,
  onChange,
  suggestions = [],
  max = 20,
  maxLength = 40,
  minLength = 1,
  lowercase = true,
  placeholder = 'Add a tag',
  disabled,
  loading,
  error,
  label = 'Tags',
}: TagEditorProps) {
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState<string>();
  const field = useFieldProps({ invalid: !!(error || localError) });
  const normalise = (raw: string) => (lowercase ? raw.trim().toLowerCase() : raw.trim());

  const add = (raw: string) => {
    const tag = normalise(raw);
    if (!tag) return;
    if (value.length >= max) return setLocalError(`You can add up to ${max} tags.`);
    if (tag.length < minLength || tag.length > maxLength) return setLocalError(`Use ${minLength} to ${maxLength} characters.`);
    if (!value.includes(tag)) onChange([...value, tag]);
    setDraft('');
    setLocalError(undefined);
  };

  const query = normalise(draft);
  const matches = suggestions.filter((s) => !value.includes(s) && (!query || s.toLowerCase().includes(query.toLowerCase()))).slice(0, 6);
  const message = error ?? localError;

  return (
    <div className="flex flex-col gap-2">
      <div
        aria-busy={loading || undefined}
        className={cn(
          'flex h-control flex-wrap items-center gap-1.5 rounded-md border border-border-strong bg-card p-1.5 transition-[border-color,box-shadow]',
          'hover:border-fg-soft focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15',
          message && 'border-negative',
          disabled && 'bg-subtle',
        )}
      >
        <ul className="contents" aria-label={label}>
          {value.map((tag) => (
            <li key={tag} className="inline-flex max-w-full items-center gap-1 rounded-sm bg-tint py-0.5 pr-0.5 pl-2.5 text-label font-medium text-fg">
              <span className="truncate">{tag}</span>
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  disabled={loading}
                  onClick={() => onChange(value.filter((t) => t !== tag))}
                  className="grid size-7 place-items-center rounded-sm hover:bg-tint-strong"
                >
                  <Icon icon={X} size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
        <input
          {...field}
          aria-label={label}
          value={draft}
          disabled={disabled || loading}
          placeholder={value.length ? '' : placeholder}
          maxLength={maxLength + 1}
          onChange={(e) => {
            if (e.target.value.endsWith(',')) add(e.target.value.slice(0, -1));
            else setDraft(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
            } else if (e.key === 'Backspace' && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => add(draft)}
          className="min-h-8 min-w-24 flex-1 bg-transparent px-2 text-body text-fg placeholder:text-fg-muted focus:outline-none"
        />
        {loading && <Spinner size={16} className="px-2 text-accent-text" />}
      </div>
      {!disabled && matches.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Suggested tags" role="group">
          {matches.map((s) => (
            <button
              key={s}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(s)}
              className="inline-flex min-h-8 items-center gap-1 rounded-full border border-dashed border-border-strong/60 px-2.5 text-label text-fg-soft hover:border-accent hover:text-accent-text"
            >
              <Icon icon={Tag} size={12} />
              {s}
            </button>
          ))}
        </div>
      )}
      <p className="text-label text-fg-muted tabular">
        {value.length} of {max}
      </p>
      {message && <ErrorText>{message}</ErrorText>}
    </div>
  );
}

export interface CouponFieldProps {
  onApply: (code: string) => void;
  onRemove: () => void;
  applied?: { code: string; summary: ReactNode };
  loading?: boolean;
  disabled?: boolean;
  error?: string;
}

export function CouponField({ onApply, onRemove, applied, loading, disabled, error }: CouponFieldProps) {
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string>();
  if (applied) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border border-positive/40 bg-positive-surface px-4 py-3" role="status">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold text-positive">
            <Icon icon={Check} size={16} /> <span className="truncate font-mono">{applied.code}</span>
          </p>
          <p className="text-label text-fg-body">{applied.summary}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onRemove} disabled={disabled}>
          Remove
        </Button>
      </div>
    );
  }
  const submit = () => {
    const clean = code.trim();
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(clean)) {
      setLocalError('Enter a coupon code of 3 to 40 letters, numbers, dashes or underscores.');
      return;
    }
    setLocalError(undefined);
    onApply(clean);
  };
  return (
    <Field label="Coupon code" error={error ?? localError} optional>
      <div className="flex gap-2">
        <Input
          icon={Tag}
          value={code}
          maxLength={40}
          autoComplete="off"
          disabled={disabled || loading}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          />
        <Button variant="secondary" onClick={submit} loading={loading} disabled={disabled || !code.trim()}>
          Apply
        </Button>
      </div>
    </Field>
  );
}
