import { Combobox, IconButton } from '@mdt/ui';
import { Building2, User, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useEndpoint } from '../api/hooks';
import { errorMessage } from '../lib/errors';
import { label, shortId } from '../lib/format';
import { useOrgName } from './kit';

export function useDebounced<T>(value: T, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

interface PickerProps {
  value: string | undefined;
  onChange: (id: string | undefined, name?: string) => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  /** Accessible name when used outside a Field. */
  ariaLabel?: string;
  className?: string;
}

function usePicker() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim());
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  return { open, setOpen, setQuery, q: q || undefined, typing: q !== query.trim(), picked, setPicked };
}

function Frame({ value, clearable, onClear, what, className, children }: { value?: string; clearable?: boolean; onClear: () => void; what: string; className?: string; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 items-center gap-1 ${className ?? ''}`}>
      <div className="min-w-0 flex-1">{children}</div>
      {clearable && value && <IconButton size="sm" icon={X} label={`Clear ${what}`} onClick={onClear} />}
    </div>
  );
}

export function OrganizationPicker({ value, onChange, placeholder = 'Choose a workspace', clearable, disabled, ariaLabel, className, activeOnly }: PickerProps & { activeOnly?: boolean }) {
  const p = usePicker();
  const results = useEndpoint('searchOrganizations', { query: { q: p.q, limit: 20, status: activeOnly ? 'active' : undefined } }, { enabled: p.open, keepPrevious: true });
  const picked = p.picked?.id === value ? p.picked?.name : undefined;
  const known = useOrgName(value, picked);
  const shown = value ? (known ?? `Workspace ${shortId(value)}`) : undefined;
  return (
    <Frame value={value} clearable={clearable} onClear={() => onChange(undefined)} what="workspace" className={className}>
      <Combobox
        label="Workspaces"
        ariaLabel={ariaLabel ? `${ariaLabel}: ${shown ?? placeholder}` : undefined}
        value={value}
        selectedLabel={shown}
        placeholder={placeholder}
        disabled={disabled}
        onOpenChange={p.setOpen}
        onQueryChange={p.setQuery}
        searching={results.isFetching || p.typing}
        emptyText={results.error ? errorMessage(results.error) : 'No workspaces match'}
        options={(results.data ?? []).map((o) => ({ value: o.id, label: o.name, description: o.status === 'active' ? o.slug : `${o.slug} · ${label(o.status)}`, icon: Building2 }))}
        onValueChange={(id) => {
          const name = results.data?.find((o) => o.id === id)?.name ?? id;
          p.setPicked({ id, name });
          onChange(id, name);
        }}
      />
    </Frame>
  );
}

export function UserPicker({ value, onChange, placeholder = 'Choose a user', clearable, disabled, ariaLabel, className, activeOnly }: PickerProps & { activeOnly?: boolean }) {
  const p = usePicker();
  const results = useEndpoint('searchUsers', { query: { q: p.q, limit: 20, status: activeOnly ? 'active' : undefined } }, { enabled: p.open, keepPrevious: true });
  const shown = value ? (p.picked?.id === value ? p.picked.name : `User ${shortId(value)}`) : undefined;
  return (
    <Frame value={value} clearable={clearable} onClear={() => onChange(undefined)} what="user" className={className}>
      <Combobox
        label="Users"
        ariaLabel={ariaLabel ? `${ariaLabel}: ${shown ?? placeholder}` : undefined}
        value={value}
        selectedLabel={shown}
        placeholder={placeholder}
        disabled={disabled}
        onOpenChange={p.setOpen}
        onQueryChange={p.setQuery}
        searching={results.isFetching || p.typing}
        emptyText={results.error ? errorMessage(results.error) : 'No users match'}
        options={(results.data ?? []).map((u) => ({ value: u.id, label: u.full_name || u.email, description: u.email, icon: User }))}
        onValueChange={(id) => {
          const user = results.data?.find((u) => u.id === id);
          const name = user?.full_name || user?.email || id;
          p.setPicked({ id, name });
          onChange(id, name);
        }}
      />
    </Frame>
  );
}
