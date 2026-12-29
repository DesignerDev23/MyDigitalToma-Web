'use client';

import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover as RPopover } from 'radix-ui';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '../lib/cn';
import { formatDate } from '../lib/format';
import { Button, IconButton } from './button';
import { controlClass, useFieldProps } from './form';
import { ErrorText, Icon, Spinner } from './icon';
import { floatingClass } from './overlay';

export interface DateRange {
  from: Date;
  to: Date;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const sameDay = (a: Date, b: Date) => a.getTime() === b.getTime();
const local = (d: Date) => formatDate(d, Intl.DateTimeFormat().resolvedOptions().timeZone);

export const dateRangePresets = [
  { id: 'today', label: 'Today', days: 1 },
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '90d', label: 'Last 90 days', days: 90 },
] as const;

export function presetRange(days: number, now = new Date()): DateRange {
  const to = startOfDay(now);
  return { from: addDays(to, -(days - 1)), to };
}

export function DateRangePicker({
  value: input,
  onChange,
  disabled,
  loading,
  error,
  maxDate = startOfDay(new Date()),
  minDate,
  placeholder = 'Any date',
  className,
}: {
  value?: DateRange;
  onChange: (range: DateRange | undefined) => void;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  maxDate?: Date;
  minDate?: Date;
  placeholder?: string;
  className?: string;
}) {
  const value = input && { from: startOfDay(input.from), to: startOfDay(input.to) };
  const field = useFieldProps({ invalid: !!error });
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [focus, setFocus] = useState(value?.from ?? maxDate);
  const [hovered, setHovered] = useState<Date | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (moveFocus.current) {
      grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
      moveFocus.current = false;
    }
  }, [focus]);

  const month = new Date(focus.getFullYear(), focus.getMonth(), 1);
  const offset = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const outOfRange = (d: Date) => d > maxDate || (!!minDate && d < minDate);

  const commit = (range: DateRange | undefined) => {
    onChange(range);
    setAnchor(null);
    setOpen(false);
  };
  const pick = (d: Date) => {
    setFocus(d);
    if (!anchor) {
      setAnchor(d);
      return;
    }
    commit(d < anchor ? { from: d, to: anchor } : { from: anchor, to: d });
  };
  const onKey = (e: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let next: Date | undefined;
    if (steps[e.key] !== undefined) next = addDays(focus, steps[e.key]!);
    if (e.key === 'Home') next = addDays(focus, -((focus.getDay() + 6) % 7));
    if (e.key === 'End') next = addDays(focus, 6 - ((focus.getDay() + 6) % 7));
    if (e.key === 'PageUp') next = new Date(focus.getFullYear(), focus.getMonth() - 1, Math.min(focus.getDate(), 28));
    if (e.key === 'PageDown') next = new Date(focus.getFullYear(), focus.getMonth() + 1, Math.min(focus.getDate(), 28));
    if (!next) return;
    e.preventDefault();
    if (outOfRange(next)) next = next > maxDate ? maxDate : minDate!;
    moveFocus.current = true;
    setFocus(next);
  };

  const previewEnd = hovered ?? focus;
  const range = anchor
    ? { from: previewEnd < anchor ? previewEnd : anchor, to: previewEnd < anchor ? anchor : previewEnd }
    : value;
  const monthLabel = new Intl.DateTimeFormat('en-NG', { month: 'long', year: 'numeric' }).format(month);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <RPopover.Root
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          setAnchor(null);
          setHovered(null);
          if (o) setFocus(value?.from ?? maxDate);
        }}
      >
        <RPopover.Trigger {...field} disabled={disabled || loading} aria-busy={loading || undefined} className={cn(controlClass, 'flex items-center gap-3 text-left')}>
          {loading ? <Spinner size={18} /> : <Icon icon={CalendarDays} size={18} className="text-fg-muted" />}
          <span className={cn('truncate tabular', !value && 'text-fg-muted')}>
            {value ? `${local(value.from)} – ${local(value.to)}` : placeholder}
          </span>
        </RPopover.Trigger>
        <RPopover.Portal>
          <RPopover.Content align="start" sideOffset={6} collisionPadding={12} aria-label="Choose a date range" className={cn(floatingClass, 'flex max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-24px)] flex-col gap-3 overflow-y-auto p-3 sm:flex-row')}>
            <div className="grid shrink-0 grid-cols-2 gap-1 sm:flex sm:w-36 sm:flex-col">
              {dateRangePresets.map((p) => (
                <Button key={p.id} variant="ghost" size="sm" className="justify-start" onClick={() => commit(presetRange(p.days, maxDate))}>
                  {p.label}
                </Button>
              ))}
              {value && (
                <Button variant="ghost" size="sm" className="justify-start" onClick={() => commit(undefined)}>
                  Clear dates
                </Button>
              )}
            </div>
            <div className="mx-auto w-fit shrink-0 rounded-md bg-card p-2 sm:p-3">
              <div className="mb-2 flex items-center justify-between">
                <IconButton size="sm" icon={ChevronLeft} label="Previous month" disabled={!!minDate && month <= minDate} onClick={() => {
                    const prev = addMonths(month, -1);
                    setFocus(minDate && prev < minDate ? startOfDay(minDate) : prev);
                  }} />
                <p aria-live="polite" className="font-display text-body font-semibold text-fg">
                  {monthLabel}
                </p>
                <IconButton size="sm" icon={ChevronRight} label="Next month" disabled={addMonths(month, 1) > maxDate} onClick={() => setFocus(addMonths(month, 1))} />
              </div>
              <div ref={grid} role="group" aria-label={monthLabel} onKeyDown={onKey} onPointerLeave={() => setHovered(null)} className="grid grid-cols-7 gap-y-1">
                {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                  <span key={d} aria-hidden="true" className="grid h-8 w-10 place-items-center text-label text-fg-muted">
                    {d}
                  </span>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <span key={`o${i}`} />
                ))}
                {Array.from({ length: count }, (_, i) => {
                  const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
                  const edge = !!range && (sameDay(d, range.from) || sameDay(d, range.to));
                  const inside = !!range && d > range.from && d < range.to;
                  return (
                    <button
                      key={i}
                      type="button"
                      tabIndex={sameDay(d, focus) ? 0 : -1}
                      disabled={outOfRange(d)}
                      aria-label={local(d)}
                      aria-pressed={edge || inside}
                      onClick={() => pick(d)}
                      onPointerEnter={() => anchor && setHovered(d)}
                      className={cn(
                        'size-10 text-label tabular transition-colors',
                        edge ? 'rounded-sm bg-accent font-semibold text-on-accent' : inside ? 'bg-tint text-fg' : 'rounded-sm text-fg-body enabled:hover:bg-hover',
                        'disabled:text-fg-disabled',
                      )}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-label text-fg-muted">{anchor ? 'Now choose the end date' : 'Choose a start date'}</p>
            </div>
          </RPopover.Content>
        </RPopover.Portal>
      </RPopover.Root>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
