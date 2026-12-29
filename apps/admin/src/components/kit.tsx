import { Badge, cn, Drawer, Dropdown, IconButton, Select, type DropdownItem } from '@mdt/ui';
import { Fact, useCopy } from '@mdt/ui/app';
import { Copy, MoreHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useEndpoint } from '../api/hooks';
import { label, shortId, toneOf } from '../lib/format';
import { useCan } from '../permissions/gate';

export { BackLink, CardsLoading, ChartLoading, Details, ExternalLinkTo, Fact, FilterSelect, ListLoading, Panel, saveBlob, TextLink, useConfirm, useCopy, useNow } from '@mdt/ui/app';

export function Status({ value, text }: { value: string | null | undefined; text?: string }) {
  if (!value) return <span className="text-fg-muted">—</span>;
  return <Badge tone={toneOf(value)}>{text ?? label(value)}</Badge>;
}

export function YesNo({ value, yes = 'Yes', no = 'No' }: { value: boolean; yes?: string; no?: string }) {
  return <Badge tone={value ? 'positive' : 'pending'}>{value ? yes : no}</Badge>;
}

export function Facts({ items, className }: { items: Array<[string, ReactNode] | false | null | undefined>; className?: string }) {
  return (
    <dl className={cn('grid gap-4 sm:grid-cols-2', className)}>
      {items.filter((i): i is [string, ReactNode] => !!i).map(([name, value]) => (
        <Fact key={name} label={name}>
          {value ?? '—'}
        </Fact>
      ))}
    </dl>
  );
}

export function IdText({ id }: { id: string | null | undefined }) {
  const copy = useCopy();
  if (!id) return <span className="text-fg-muted">—</span>;
  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <code className="truncate font-mono text-label" title={id}>
        {id}
      </code>
      <IconButton size="sm" icon={Copy} label="Copy ID" onClick={() => void copy(id, 'ID copied')} />
    </span>
  );
}

export function JsonView({ value, summary = 'Show data', open }: { value: unknown; summary?: string; open?: boolean }) {
  if (value === null || value === undefined || (typeof value === 'object' && !Object.keys(value).length)) return <span className="text-label text-fg-muted">None</span>;
  return (
    <details open={open} className="text-label">
      <summary className="min-h-8 cursor-pointer py-1.5 font-medium text-fg-soft">{summary}</summary>
      <pre className="max-h-96 overflow-auto rounded-sm bg-subtle p-3 font-mono text-label break-words whitespace-pre-wrap text-fg">{typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}

export const linkClass = 'rounded-sm font-medium text-accent-text underline-offset-4 hover:underline';

/** Resolves a workspace name from the latest workspaces list. */
export function useOrgName(id: string | null | undefined, known?: string | null) {
  const list = useEndpoint('organizations', {}, { enabled: !!id && !known, staleTime: 5 * 60_000 });
  return known || list.data?.find((o) => o.id === id)?.name;
}

export function OrgLink({ id, name }: { id: string | null | undefined; name?: string | null }) {
  const resolved = useOrgName(id, name);
  if (!id) return <span className="text-fg-muted">—</span>;
  return (
    <Link to={`/workspaces/${id}`} className={linkClass} title={id}>
      {resolved ?? `Workspace ${shortId(id)}`}
    </Link>
  );
}

export function UserLink({ id, children }: { id: string | null | undefined; children?: ReactNode }) {
  const access = useCan();
  const list = useEndpoint('users', {}, { enabled: !!id && children === undefined, staleTime: 5 * 60_000 });
  if (!id) return <span className="text-fg-muted">—</span>;
  const known = list.data?.find((u) => u.id === id);
  const text = children ?? (known ? known.full_name || known.email : `User ${shortId(id)}`);
  if (!access.call('user')) return <span title={id}>{text}</span>;
  return (
    <Link to={`/users/${id}`} className={linkClass}>
      {text}
    </Link>
  );
}

export function RowMenu({ label: name, items }: { label: string; items: Array<DropdownItem | 'separator' | false | null | undefined> }) {
  const list = items.filter((i): i is DropdownItem | 'separator' => !!i);
  if (!list.length) return null;
  return <Dropdown trigger={<IconButton size="sm" icon={MoreHorizontal} label={`Actions for ${name}`} />} items={list} />;
}

export function DetailDrawer({ open, onClose, title, description, footer, wide, children }: { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; footer?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} title={title} description={description} footer={footer} className={wide ? 'max-w-3xl' : undefined}>
      <div className="flex flex-col gap-5">{children}</div>
    </Drawer>
  );
}

export function Cell({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="font-medium break-words text-fg">{main}</div>
      {sub && <div className="text-label break-words text-fg-muted">{sub}</div>}
    </div>
  );
}

export function OpenButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn(linkClass, 'min-h-8 text-left break-words')}>
      {children}
    </button>
  );
}

export function useDays(fallback = 30) {
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('days'));
  const days = Number.isInteger(raw) && raw >= 1 && raw <= 365 ? raw : fallback;
  const setDays = (next: number) =>
    setParams(
      (current) => {
        const out = new URLSearchParams(current);
        if (next === fallback) out.delete('days');
        else out.set('days', String(next));
        return out;
      },
      { replace: true },
    );
  return [days, setDays] as const;
}

export function DaysPicker({ value, onChange }: { value: number; onChange: (days: number) => void }) {
  const choices = [7, 30, 90, 365];
  const list = choices.includes(value) ? choices : [...choices, value].sort((a, b) => a - b);
  return <Select label="Period" className="w-40" value={String(value)} onValueChange={(v) => onChange(Number(v))} options={list.map((d) => ({ value: String(d), label: `Last ${d} days` }))} />;
}

export function useTab<T extends string>(tabs: readonly T[], key = 'tab') {
  const [params, setParams] = useSearchParams();
  const raw = params.get(key) as T | null;
  const tab = raw && tabs.includes(raw) ? raw : tabs[0]!;
  const setTab = (next: T) => setParams(next === tabs[0] ? {} : { [key]: next }, { replace: true });
  return [tab, setTab] as const;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-card-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
