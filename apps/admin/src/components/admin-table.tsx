import { isUuid } from '@mdt/api';
import { platformEndpoints, type PlatformEndpoint, type PlatformResponse } from '@mdt/api/platform';
import { Button, DataTable, SearchInput, StateView, type Column, type Option } from '@mdt/ui';
import { FilterSelect } from '@mdt/ui/app';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useEndpoint, type Row } from '../api/hooks';
import { isStatus } from '../lib/errors';
import { formatNumber } from '../lib/format';
import { OrganizationPicker, useDebounced } from './pickers';
import { ErrorState } from './states';

export const PAGE_SIZE = 50;
const MAX_OFFSET = 100_000;

type ListEndpoint = { [K in PlatformEndpoint]: PlatformResponse<K> extends unknown[] ? K : never }[PlatformEndpoint];

export function pageQuery(page: number, size = PAGE_SIZE, hasTotal = false) {
  return { limit: hasTotal ? size : Math.min(200, size + 1), offset: Math.min(MAX_OFFSET, Math.max(0, page - 1) * size) };
}

export function slicePage<T>(rows: T[], page: number, size = PAGE_SIZE, hasTotal = false) {
  const total = hasTotal ? ((rows[0] as { total?: number } | undefined)?.total ?? (page === 1 ? 0 : undefined)) : undefined;
  const hasNext = hasTotal ? (total !== undefined ? page * size < total : false) : rows.length > size;
  return { rows: rows.slice(0, size), total, hasNext: hasNext && page * size <= MAX_OFFSET, pages: total !== undefined ? Math.max(1, Math.ceil(total / size)) : undefined };
}

/** Reads and writes list filters in the URL. */
export function useListParams(prefix = '') {
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(prefix + key) || undefined;
  const set = useCallback(
    (changes: Record<string, string | undefined>) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (!('page' in changes)) next.delete(`${prefix}page`);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(prefix + key, value);
            else next.delete(prefix + key);
          }
          return next;
        },
        { replace: true },
      ),
    [prefix, setParams],
  );
  const raw = Number(get('page'));
  const page = Number.isInteger(raw) && raw > 0 ? raw : 1;
  return { get, set, page };
}

export function SearchFilter({ value, onChange, label }: { value: string | undefined; onChange: (v: string | undefined) => void; label: string }) {
  const [text, setText] = useState(value ?? '');
  const settled = useDebounced(text.trim());
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if ((settled || undefined) !== latest.current.value) latest.current.onChange(settled || undefined);
  }, [settled]);
  return <SearchInput aria-label={label} placeholder={label} maxLength={120} value={text} onChange={(e) => setText(e.target.value)} />;
}

export interface AdminTableProps<K extends ListEndpoint> {
  endpoint: K;
  caption: string;
  columns: Column<Row<K>>[];
  rowKey?: (row: Row<K>) => string;
  onRowClick?: (row: Row<K>) => void;
  statuses?: Option[];
  statusLabel?: string;
  search?: string;
  /** Fixed filters, for example a workspace's own invoices. */
  fixed?: Record<string, string>;
  /** Extra query values already validated by the caller. */
  extra?: Record<string, string | undefined>;
  filters?: ReactNode;
  toolbar?: ReactNode;
  prefix?: string;
  size?: number;
  empty?: string;
  emptyAction?: ReactNode;
  /** Client-side filtering for unpaged lists. */
  filter?: (row: Row<K>) => boolean;
  refetchInterval?: number | false;
}

export function AdminTable<K extends ListEndpoint>(props: AdminTableProps<K>) {
  const { endpoint, caption, columns, onRowClick, statuses, statusLabel = 'Status', search, fixed, extra, filters, toolbar, prefix = '', size = PAGE_SIZE, empty, emptyAction, filter, refetchInterval } = props;
  const accepted = platformEndpoints[endpoint].query;
  const paged = accepted.includes('limit');
  const hasTotal = endpoint === 'searchOrganizations' || endpoint === 'searchUsers';
  const params = useListParams(prefix);

  const org = params.get('organizationId');
  const status = params.get('status');
  const q = params.get('q')?.slice(0, 120);
  const showOrg = accepted.includes('organizationId') && !fixed?.organizationId;
  const showStatus = accepted.includes('status') && !!statuses && !fixed?.status;
  const showSearch = accepted.includes('q') && !!search;

  const query = {
    ...(paged ? pageQuery(params.page, size, hasTotal) : {}),
    ...(showOrg && isUuid(org) ? { organizationId: org } : {}),
    ...(showStatus && status && status.length <= 40 ? { status } : {}),
    ...(showSearch && q ? { q } : {}),
    ...extra,
    ...fixed,
  };
  const result = useEndpoint(endpoint, { query: query as never }, { keepPrevious: true, refetchInterval });
  const data = (result.data ?? []) as Row<K>[];
  const view = paged ? slicePage(data, params.page, size, hasTotal) : { rows: filter ? data.filter(filter) : data, total: undefined, hasNext: false, pages: undefined };
  const filtered = !!(org || status || q || Object.values(extra ?? {}).some(Boolean));

  const rowKey = props.rowKey ?? ((row: Row<K>) => (row as { id: string }).id);
  const bar = showOrg || showStatus || showSearch || filters || toolbar;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {bar && (
        <div className="flex flex-wrap items-center gap-2">
          {showSearch && (
            <div className="w-full sm:w-64">
              <SearchFilter value={q} label={search} onChange={(v) => params.set({ q: v })} />
            </div>
          )}
          {showOrg && <OrganizationPicker className="w-full sm:w-64" clearable ariaLabel="Workspace" placeholder="All workspaces" value={isUuid(org) ? org : undefined} onChange={(id) => params.set({ organizationId: id })} />}
          {showStatus && <FilterSelect className="w-full sm:w-48" label={statusLabel} all={`All ${statusLabel.toLowerCase()}`} value={status} onChange={(v) => params.set({ status: v })} options={statuses} />}
          {filters}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" icon={RefreshCw} loading={result.isFetching && !result.isPending} onClick={() => void result.refetch()}>
              Refresh
            </Button>
            {toolbar}
          </div>
        </div>
      )}
      {result.error && (!result.data || isStatus(result.error, 403)) ? (
        <div className="depth-card rounded-lg">
          <ErrorState error={result.error} onRetry={() => void result.refetch()} retrying={result.isFetching} compact />
        </div>
      ) : (
        <DataTable
          caption={caption}
          columns={columns}
          rows={view.rows}
          rowKey={rowKey}
          onRowClick={onRowClick}
          loading={result.isPending}
          refreshing={result.isPlaceholderData}
          empty={<StateView kind="empty" compact title={filtered ? 'No matches' : (empty ?? 'Nothing here yet')} description={filtered ? 'Try changing or clearing the filters.' : 'New records will appear here.'} action={filtered ? undefined : emptyAction} />}
          footer={
            paged && (params.page > 1 || view.hasNext || (view.total ?? 0) > 0) ? (
              <nav aria-label={`${caption} pages`} className="flex flex-wrap items-center justify-between gap-3 text-label text-fg-soft">
                <p className="tabular">
                  {view.total !== undefined ? `${formatNumber(view.total)} total · Page ${params.page} of ${view.pages}` : `Page ${params.page}`}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={params.page <= 1} onClick={() => params.set({ page: params.page > 2 ? String(params.page - 1) : undefined })}>
                    Previous
                  </Button>
                  <Button size="sm" variant="secondary" iconRight={ChevronRight} disabled={!view.hasNext || result.isPlaceholderData} onClick={() => params.set({ page: String(params.page + 1) })}>
                    Next
                  </Button>
                </div>
              </nav>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export type Cols<K extends ListEndpoint> = Column<Row<K>>[];

/** Scopes a table to one workspace when embedded in its detail page. */
export const scoped = (organizationId: string | undefined, prefix: string) => (organizationId ? { fixed: { organizationId }, prefix: `${prefix}_`, size: 10 } : {});
