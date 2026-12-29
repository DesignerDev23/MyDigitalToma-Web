'use client';

import { motion } from 'motion/react';
import { Check, ChevronDown, ChevronsUpDown, X, type LucideIcon } from 'lucide-react';
import { Popover as RPopover, RadioGroup, Select as RSelect, Switch as RSwitch, Tabs as RTabs } from 'radix-ui';
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { transitions } from '../motion/presets';
import type { DemoState } from './button';
import { controlClass, useFieldProps } from './form';
import { ErrorText, Icon, Spinner } from './icon';
import { floatingClass } from './overlay';

export interface Option<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: LucideIcon;
  disabled?: boolean;
  count?: number;
}

const optionClass =
  'relative flex h-control cursor-pointer items-center gap-3 rounded-sm px-3 py-2 text-body text-fg-body outline-none select-none hover:bg-hover data-highlighted:bg-tint data-highlighted:text-fg aria-selected:bg-tint aria-selected:text-fg data-disabled:pointer-events-none data-disabled:text-fg-disabled aria-disabled:pointer-events-none aria-disabled:text-fg-disabled';

export interface SelectProps<T extends string = string> {
  value?: T;
  onValueChange: (value: T) => void;
  options: Option<T>[];
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  invalid?: boolean;
  label?: string;
  className?: string;
  demoState?: DemoState;
  name?: string;
}

export function Select<T extends string = string>({ value, onValueChange, options, placeholder = 'Choose one', disabled, loading, invalid, label, className, demoState, name }: SelectProps<T>) {
  const field = useFieldProps({ invalid });
  return (
    <RSelect.Root value={value ?? ''} onValueChange={(v) => v && onValueChange(v as T)} disabled={disabled || loading} name={name}>
      <RSelect.Trigger {...field} aria-label={label} aria-busy={loading || undefined} data-demo={demoState} className={cn(controlClass, 'flex items-center justify-between gap-3 text-left data-placeholder:text-fg-muted', className)}>
        <span className="truncate">
          <RSelect.Value placeholder={placeholder} />
        </span>
        {loading ? <Spinner size={16} /> : <Icon icon={ChevronDown} size={16} className="text-fg-muted" />}
      </RSelect.Trigger>
      <RSelect.Portal>
        <RSelect.Content position="popper" sideOffset={6} collisionPadding={12} className={cn(floatingClass, 'max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden p-1.5')}>
          <RSelect.Viewport>
            {options.map((o) => (
              <RSelect.Item key={o.value} value={o.value} disabled={o.disabled} className={cn(optionClass, 'pr-9')}>
                {o.icon && <Icon icon={o.icon} size={16} />}
                <RSelect.ItemText>{o.label}</RSelect.ItemText>
                {o.description && <span className="text-label text-fg-muted">{o.description}</span>}
                <RSelect.ItemIndicator className="absolute right-3 text-accent-text">
                  <Icon icon={Check} size={16} />
                </RSelect.ItemIndicator>
              </RSelect.Item>
            ))}
          </RSelect.Viewport>
        </RSelect.Content>
      </RSelect.Portal>
    </RSelect.Root>
  );
}

export function Combobox<T extends string = string>({ value, onValueChange, options, placeholder = 'Search…', disabled, loading, invalid, label = 'Options', className, emptyText = 'No matches', onQueryChange, onOpenChange, searching, selectedLabel, ariaLabel }: SelectProps<T> & { emptyText?: string; onQueryChange?: (query: string) => void; onOpenChange?: (open: boolean) => void; searching?: boolean; selectedLabel?: string; ariaLabel?: string }) {
  const field = useFieldProps({ invalid });
  const listId = useId();
  const [open, setOpenState] = useState(false);
  const [query, setQueryState] = useState('');
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const setQuery = (next: string) => {
    setQueryState(next);
    onQueryChange?.(next);
  };
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const shown = selectedLabel ?? options.find((o) => o.value === value)?.label;
  const remote = !!onQueryChange;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q && !remote ? options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)) : options;
  }, [options, query, remote]);

  const choose = (option?: Option<T>) => {
    if (!option || option.disabled) return;
    onValueChange(option.value);
    setOpen(false);
    setQuery('');
  };
  const move = (delta: number) => {
    if (!filtered.length) return;
    const next = (active + delta + filtered.length) % filtered.length;
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <RPopover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setQuery('');
        setActive(Math.max(0, options.findIndex((x) => x.value === value)));
      }}
    >
      <RPopover.Trigger {...field} aria-label={ariaLabel} disabled={disabled || loading} aria-busy={loading || undefined} aria-haspopup="listbox" className={cn(controlClass, 'flex items-center justify-between gap-3 text-left', className)}>
        <span className={cn('truncate', !shown && 'text-fg-muted')}>{shown ?? placeholder}</span>
        {loading ? <Spinner size={16} /> : <Icon icon={ChevronsUpDown} size={16} className="text-fg-muted" />}
      </RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content align="start" sideOffset={6} collisionPadding={12} aria-label={label} className={cn(floatingClass, 'w-(--radix-popover-trigger-width) min-w-60 overflow-hidden')}>
          <input
            role="combobox"
            aria-label={`Search ${label}`}
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={filtered[active] ? `${listId}-${active}` : undefined}
            value={query}
            placeholder="Type to filter"
            maxLength={remote ? 120 : undefined}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                move(1);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                move(-1);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                choose(filtered[active]);
              }
            }}
            className="h-control w-full border-b bg-card px-control text-body text-fg placeholder:text-fg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
          />
          {searching && <div className="indeterminate h-0.5" aria-hidden="true" />}
          <ul ref={listRef} id={listId} role="listbox" aria-label={label} aria-busy={searching || undefined} className="max-h-64 overflow-y-auto p-1.5">
            {filtered.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                aria-disabled={o.disabled || undefined}
                onPointerMove={() => setActive(i)}
                onClick={() => choose(o)}
                className={optionClass}
              >
                {o.icon && <Icon icon={o.icon} size={16} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{o.label}</span>
                  {o.description && <span className="block truncate text-label text-fg-muted">{o.description}</span>}
                </span>
                {o.value === value && <Icon icon={Check} size={16} className="text-accent-text" />}
              </li>
            ))}
            {!filtered.length && <li role="presentation" className="px-3 py-4 text-center text-label text-fg-muted">{searching ? 'Searching…' : emptyText}</li>}
          </ul>
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}

export function Switch({ checked, onCheckedChange, label, description, disabled, loading, error, hideLabel, demoState, className }: { checked: boolean; onCheckedChange: (checked: boolean) => void; label: string; description?: string; disabled?: boolean; loading?: boolean; error?: string; hideLabel?: boolean; demoState?: DemoState; className?: string }) {
  const id = useId();
  const describedBy = [description && `${id}-d`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
  const control = (
    <RSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled || loading}
      aria-label={hideLabel ? label : undefined}
      aria-describedby={describedBy}
      aria-busy={loading || undefined}
      aria-invalid={!!error || undefined}
      data-demo={demoState}
      className={cn(
        'group relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent bg-border-strong p-0.5 transition-colors',
        'before:absolute before:-inset-2 hover:bg-fg-soft data-[state=checked]:bg-accent data-[state=checked]:hover:bg-accent-hover',
        'active:scale-95 disabled:opacity-50 aria-invalid:ring-2 aria-invalid:ring-negative aria-invalid:ring-offset-2 aria-invalid:ring-offset-card',
        'data-[demo=hover]:bg-fg-soft data-[demo=focus]:outline-2 data-[demo=focus]:outline-offset-2 data-[demo=focus]:outline-focus',
      )}
    >
      <RSwitch.Thumb className="grid size-5 place-items-center rounded-full bg-card text-fg shadow-card dark:bg-fg dark:text-canvas group-data-[state=checked]:dark:text-accent transition-transform duration-150 group-data-[state=checked]:translate-x-5 group-data-[state=checked]:bg-on-accent">
        {loading && <Spinner size={12} />}
      </RSwitch.Thumb>
    </RSwitch.Root>
  );
  if (hideLabel) return control;
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <label htmlFor={id} className="block font-medium text-fg">
          {label}
        </label>
        {description && (
          <p id={`${id}-d`} className="text-label text-fg-muted">
            {description}
          </p>
        )}
        {error && <ErrorText id={`${id}-e`}>{error}</ErrorText>}
      </div>
      {control}
    </div>
  );
}

export function SegmentedControl<T extends string = string>({ value, onValueChange, options, label, disabled, loading, invalid, className, iconOnly }: Omit<SelectProps<T>, 'value'> & { value: T; label: string; iconOnly?: boolean }) {
  const layoutId = useId();
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      disabled={disabled || loading}
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-busy={loading || undefined}
      orientation="horizontal"
      className={cn('inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-md bg-track p-1', invalid && 'ring-2 ring-negative', className)}
    >
      {options.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          aria-label={iconOnly ? o.label : undefined}
          className="relative isolate flex h-control-sm items-center justify-center gap-2 rounded-sm px-3 text-label font-medium whitespace-nowrap text-fg-soft transition-colors hover:text-fg active:scale-[0.98] disabled:text-fg-disabled data-[state=checked]:text-fg dark:data-[state=checked]:text-on-accent"
        >
          {o.value === value && <motion.span layoutId={layoutId} transition={transitions.indicator} className="absolute inset-0 -z-10 rounded-sm bg-card shadow-raised dark:bg-accent" />}
          {o.icon && <Icon icon={o.icon} size={16} />}
          {!iconOnly && o.label}
          {o.count !== undefined && <span className="tabular opacity-90">{o.count}</span>}
        </RadioGroup.Item>
      ))}
      {loading && <Spinner size={14} className="px-1" />}
    </RadioGroup.Root>
  );
}

export function Tabs<T extends string = string>({ value, onValueChange, tabs, label, children, className }: { value: T; onValueChange: (v: T) => void; tabs: Option<T>[]; label: string; children?: ReactNode; className?: string }) {
  const layoutId = useId();
  return (
    <RTabs.Root value={value} onValueChange={(v) => onValueChange(v as T)} className={className}>
      <RTabs.List aria-label={label} className="flex gap-1 overflow-x-auto overflow-y-hidden border-b">
        {tabs.map((tab) => (
          <RTabs.Trigger
            key={tab.value}
            value={tab.value}
            disabled={tab.disabled}
            className="relative flex h-control items-center gap-2 rounded-t-sm px-4 whitespace-nowrap font-medium text-fg-muted transition-colors hover:bg-hover hover:text-fg focus-visible:-outline-offset-2 disabled:text-fg-disabled disabled:hover:bg-transparent data-[state=active]:text-accent-text"
          >
            {tab.icon && <Icon icon={tab.icon} size={16} />}
            {tab.label}
            {tab.count !== undefined && <span className="rounded-full bg-track px-2 text-label text-fg-soft tabular">{tab.count}</span>}
            {tab.value === value && <motion.span layoutId={layoutId} transition={transitions.indicator} className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" />}
          </RTabs.Trigger>
        ))}
      </RTabs.List>
      {children}
    </RTabs.Root>
  );
}

export function TabPanel({ value, children, className }: { value: string; children: ReactNode; className?: string }) {
  return (
    <RTabs.Content value={value} className={cn('pt-6', className)}>
      {children}
    </RTabs.Content>
  );
}

export function Chip({ children, selected, onClick, onRemove, icon, disabled, loading, invalid, demoState, className }: { children: string; selected?: boolean; onClick?: () => void; onRemove?: () => void; icon?: LucideIcon; disabled?: boolean; loading?: boolean; invalid?: boolean; demoState?: DemoState; className?: string }) {
  const base = cn(
    'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-label font-medium transition-colors [@media(pointer:coarse)]:min-h-11',
    selected ? 'border-accent bg-tint text-accent-text' : 'border-border-strong/60 bg-card text-fg-soft',
    invalid && 'border-negative text-negative',
    disabled && 'cursor-not-allowed border-border bg-subtle text-fg-disabled',
    className,
  );
  const glyph = loading ? <Spinner size={14} /> : icon ? <Icon icon={icon} size={14} /> : selected && !onRemove ? <Icon icon={Check} size={14} /> : null;
  if (onRemove) {
    return (
      <span className={cn(base, 'pr-1')}>
        {glyph}
        {children}
        <button type="button" disabled={disabled} onClick={onRemove} aria-label={`Remove ${children}`} className="grid size-7 place-items-center rounded-full hover:bg-tint-strong">
          <Icon icon={X} size={14} />
        </button>
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={onClick}
      data-demo={demoState}
      className={cn(base, 'enabled:hover:border-accent enabled:active:scale-[0.97] data-[demo=hover]:border-accent data-[demo=focus]:outline-2 data-[demo=focus]:outline-offset-2 data-[demo=focus]:outline-focus')}
    >
      {glyph}
      {children}
    </button>
  );
}
