'use client';

import { Bell, CheckCheck, CornerDownLeft, Search, type LucideIcon } from 'lucide-react';
import { Dialog as RDialog, Popover as RPopover } from 'radix-ui';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button, IconButton } from './button';
import { ListSkeleton, SkeletonBlock, StateView } from './feedback';
import { Icon, IconTile, Spinner } from './icon';
import { floatingClass } from './overlay';

export interface Command {
  id: string;
  label: string;
  group: string;
  icon?: LucideIcon;
  keywords?: string;
  shortcut?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export function useCommandShortcut(onTrigger: () => void) {
  const ref = useRef(onTrigger);
  useEffect(() => {
    ref.current = onTrigger;
  }, [onTrigger]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        ref.current();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}

export function CommandPalette({ open, onOpenChange, commands, onSearch, results, onQueryChange, loading, error, placeholder = 'Search pages and actions' }: { open: boolean; onOpenChange: (open: boolean) => void; commands: Command[]; onSearch?: (query: string) => void; results?: Command[]; onQueryChange?: (query: string) => void; loading?: boolean; error?: string; placeholder?: string }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = q ? [...(results ?? []), ...commands.filter((c) => `${c.label} ${c.group} ${c.keywords ?? ''}`.toLowerCase().includes(q))] : commands;
    if (q && onSearch) {
      return [...found, { id: '__search', label: `Search mentions for “${query.trim()}”`, group: 'Mentions', icon: Search, onSelect: () => onSearch(query.trim()) }];
    }
    return found;
  }, [commands, query, onSearch, results]);

  useEffect(() => {
    onQueryChange?.(open ? query.trim() : '');
  }, [open, query, onQueryChange]);

  const groups = useMemo(() => {
    const map = new Map<string, Array<{ item: Command; index: number }>>();
    items.forEach((item, index) => map.set(item.group, [...(map.get(item.group) ?? []), { item, index }]));
    return [...map.entries()];
  }, [items]);
  const ordered = groups.flatMap(([, entries]) => entries.map((e) => e.item));

  const run = (item?: Command) => {
    if (!item || item.disabled) return;
    onOpenChange(false);
    item.onSelect();
  };
  const move = (delta: number) => {
    if (!ordered.length) return;
    const next = (active + delta + ordered.length) % ordered.length;
    setActive(next);
    list.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="overlay-fade fixed inset-0 z-overlay bg-overlay" />
        <RDialog.Content className="dialog-in depth-modal-glass fixed inset-x-0 top-[10dvh] z-overlay mx-auto flex max-h-[75dvh] w-[calc(100%-24px)] max-w-2xl flex-col overflow-hidden rounded-xl outline-none">
          <RDialog.Title className="sr-only">Command palette</RDialog.Title>
          <RDialog.Description className="sr-only">Type to find a page or action. Use the arrow keys and Enter.</RDialog.Description>
          <div className="flex items-center gap-3 px-5">
            {loading ? <Spinner className="text-accent-text" /> : <Icon icon={Search} className="text-fg-muted" />}
            <input
              role="combobox"
              aria-label="Search commands"
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-activedescendant={ordered[active] ? `${id}-${active}` : undefined}
              aria-autocomplete="list"
              value={query}
              placeholder={placeholder}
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
                  run(ordered[active]);
                }
              }}
              className="h-16 min-w-0 flex-1 bg-transparent text-lead text-fg placeholder:text-fg-muted focus:outline-none"
            />
            <RDialog.Close asChild>
              <button type="button" className="min-h-9 rounded-sm border px-2 text-label text-fg-muted hover:bg-hover">
                Esc
              </button>
            </RDialog.Close>
          </div>
          <div className="mx-1.5 mb-1.5 min-h-0 flex-1 overflow-y-auto rounded-lg bg-modal p-2">
          {error && <p role="alert" className="px-3 py-2 text-label text-negative">{error}</p>}
          <div ref={list} id={`${id}-list`} role="listbox" aria-label="Commands">
            {groups.map(([group, entries], g) => (
              <div key={group} role="group" aria-labelledby={`${id}-g${g}`}>
                <p id={`${id}-g${g}`} className="eyebrow px-3 pt-3 pb-1">
                  {group}
                </p>
                {entries.map(({ item }) => {
                  const index = ordered.indexOf(item);
                  return (
                    <div
                      key={item.id}
                      id={`${id}-${index}`}
                      data-index={index}
                      role="option"
                      aria-selected={index === active}
                      aria-disabled={item.disabled || undefined}
                      onPointerMove={() => setActive(index)}
                      onClick={() => run(item)}
                      className={cn('flex h-control items-center gap-3 rounded-md px-3 transition-colors', index === active ? 'bg-tint text-fg' : 'text-fg-body', item.disabled && 'text-fg-disabled')}
                    >
                      {item.icon && <Icon icon={item.icon} size={18} className={index === active ? 'text-accent-text' : undefined} />}
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.shortcut && <kbd className="font-sans text-label text-fg-muted">{item.shortcut}</kbd>}
                      {index === active && <Icon icon={CornerDownLeft} size={14} className="text-fg-muted" />}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {!items.length && !loading && <p className="px-3 py-10 text-center text-fg-muted">Nothing matches that search.</p>}
          </div>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

export interface NotificationItem {
  id: string;
  title: string;
  body?: string | null;
  time: string;
  unread: boolean;
  icon?: LucideIcon;
}

export interface NotificationCentreProps {
  items: NotificationItem[];
  onSelect: (item: NotificationItem) => void;
  onMarkAllRead?: () => void;
  markingAll?: boolean;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  footer?: ReactNode;
}

export function NotificationCentre({ items, onSelect, onMarkAllRead, markingAll, loading, error, onRetry, footer }: NotificationCentreProps) {
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const unread = items.filter((i) => i.unread).length;
  const shown = onlyUnread ? items.filter((i) => i.unread) : items;
  return (
    <RPopover.Root open={open} onOpenChange={setOpen}>
      <RPopover.Trigger asChild>
        <IconButton icon={Bell} label="Notifications" badge={unread || undefined} />
      </RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content aria-label="Notifications" align="end" sideOffset={8} collisionPadding={12} className={cn(floatingClass, 'flex max-h-[min(640px,80dvh)] w-100 max-w-[calc(100vw-24px)] flex-col overflow-hidden')}>
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <h2 className="text-card-title">Notifications</h2>
            {onMarkAllRead && (
              <Button variant="ghost" size="sm" icon={CheckCheck} onClick={onMarkAllRead} loading={markingAll} disabled={!unread}>
                Mark all read
              </Button>
            )}
          </div>
          <div className="flex gap-2 px-4 pb-3" role="group" aria-label="Filter notifications">
            {[false, true].map((flag) => (
              <button key={String(flag)} type="button" aria-pressed={onlyUnread === flag} onClick={() => setOnlyUnread(flag)} className={cn('min-h-8 rounded-full px-3 text-label font-medium transition-colors', onlyUnread === flag ? 'bg-accent text-on-accent' : 'text-fg-soft hover:bg-hover')}>
                {flag ? `Unread (${unread})` : 'All'}
              </button>
            ))}
          </div>
          <div className="mx-1.5 mb-1.5 min-h-0 flex-1 overflow-y-auto rounded-md bg-card">
            {loading ? (
              <SkeletonBlock label="Loading notifications" className="px-4">
                <ListSkeleton rows={3} />
              </SkeletonBlock>
            ) : error ? (
              <div className="px-4">
                <StateView kind="error" description={error} onRetry={onRetry} compact />
              </div>
            ) : !shown.length ? (
              <div className="px-4">
                <StateView kind="empty" icon={Bell} title={onlyUnread ? 'All caught up' : 'No notifications yet'} description="Alerts, reports and billing updates will show up here." compact />
              </div>
            ) : (
              <ul className="divide-y">
                {shown.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(item);
                        setOpen(false);
                      }}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-hover focus-visible:-outline-offset-2"
                    >
                      <IconTile icon={item.icon ?? Bell} size="sm" active={item.unread} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-body text-fg', item.unread && 'font-semibold')}>
                          {item.unread && <span className="sr-only">Unread: </span>}
                          {item.title}
                        </span>
                        {item.body && <span className="line-clamp-2 text-label text-fg-soft">{item.body}</span>}
                        <span className="mt-1 block text-label text-fg-muted">{item.time}</span>
                      </span>
                      {item.unread && <span aria-hidden="true" className="signal-dot mt-2" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {footer && <div className="border-t p-2">{footer}</div>}
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}
