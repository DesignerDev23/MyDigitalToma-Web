import type { Mention } from '@mdt/api';
import { Badge, Banner, Button, Card, Chip, cn, DataTable, dateRangePresets, DateRangePicker, Drawer, EmptyState, Field, formatDate, foundBySearch, Icon, IconButton, IconTile, Input, MentionCard, MentionCardSkeleton, presetRange, SearchInput, SegmentedControl, SentimentChip, sourceInfo, transitions, type Column, type DateRange } from '@mdt/ui';
import { Bookmark, Download, LayoutGrid, Link2, Rows3, SlidersHorizontal, Tag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useTimeZone } from '../../api/actions';
import { useEndpoint } from '../../api/hooks';
import { FilterSelect, useCopy, useInView } from '../../components/kit';
import { ErrorState, PageHeader, useTitle } from '../../components/states';
import { analysisOptions, discoveryOptions, mentionDate, mentionTitle, plural, sentimentOptions, sourceOptions } from '../../lib/labels';
import { filterKeys, filterLabel, readFilters, writeFilters, type FilterKey, type MentionFilters } from '../../lib/mention-filters';
import { keys, readStored, store } from '../../lib/storage';
import { useCan } from '../../permissions/gate';
import { CollectButton } from '../collection/collection';
import { ExportDialog } from './export-dialog';
import { useBookmark, useKnownTags, useMentionList } from './mention-data';
import { TagDialog } from './tag-dialog';

const toRange = (f: MentionFilters): DateRange | undefined => (f.from || f.to ? { from: new Date(f.from ?? f.to!), to: new Date(f.to ?? Date.now()) } : undefined);
const fromRange = (r: DateRange | undefined): Pick<MentionFilters, 'from' | 'to'> =>
  r ? { from: r.from.toISOString(), to: new Date(r.to.getFullYear(), r.to.getMonth(), r.to.getDate(), 23, 59, 59, 999).toISOString() } : { from: undefined, to: undefined };

const notes: Record<string, string> = {
  language: 'Mentions cannot be filtered by language, so this shows mentions whose text contains that language name.',
  author: 'Mentions cannot be filtered by author, so this shows mentions whose text contains that author name.',
};

function TextFilter({ label, value, max, placeholder, suggestions, onApply }: { label: string; value: string | undefined; max: number; placeholder: string; suggestions: string[]; onApply: (v: string | undefined) => void }) {
  const [draft, setDraft] = useState(value ?? '');
  const list = useId();
  const apply = () => {
    const next = draft.trim() || undefined;
    if (next !== value) onApply(next);
  };
  return (
    <Field label={label}>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <Input value={draft} maxLength={max} placeholder={placeholder} list={list} onChange={(e) => setDraft(e.target.value)} onBlur={apply} />
        <datalist id={list}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <Button type="submit" variant="secondary" aria-label={`Apply ${label.toLowerCase()}`}>
          Apply
        </Button>
      </form>
    </Field>
  );
}

function MoreFilters({ filters, update, open, onOpenChange }: { filters: MentionFilters; update: (patch: Partial<MentionFilters>) => void; open: boolean; onOpenChange: (o: boolean) => void }) {
  const dashboard = useEndpoint('dashboard', {}, { enabled: open, staleTime: 60_000 });
  const tags = useKnownTags();
  const topics = dashboard.data?.topics.flatMap((t) => (t.topic ? [t.topic] : [])) ?? [];
  return (
    <Drawer open={open} onOpenChange={onOpenChange} title="More filters" footer={<Button onClick={() => onOpenChange(false)}>Show results</Button>}>
      <div className="flex flex-col gap-5">
        <Field label="How it was found">
          <FilterSelect label="How it was found" all="Any method" value={filters.discoveryMethod} options={discoveryOptions} onChange={(v) => update({ discoveryMethod: v as MentionFilters['discoveryMethod'] })} />
        </Field>
        <Field label="Analysis">
          <FilterSelect label="Analysis" all="Any status" value={filters.analysisStatus} options={analysisOptions} onChange={(v) => update({ analysisStatus: v as MentionFilters['analysisStatus'] })} />
        </Field>
        <Field label="Bookmarks">
          <FilterSelect
            label="Bookmarks"
            all="All mentions"
            value={filters.bookmarked === undefined ? undefined : String(filters.bookmarked)}
            options={[
              { value: 'true', label: 'Bookmarked' },
              { value: 'false', label: 'Not bookmarked' },
            ]}
            onChange={(v) => update({ bookmarked: v === undefined ? undefined : v === 'true' })}
          />
        </Field>
        <TextFilter key={`topic-${filters.topic}`} label="Topic" max={80} placeholder="Exact topic name" value={filters.topic} suggestions={topics} onApply={(topic) => update({ topic })} />
        <TextFilter key={`tag-${filters.tag}`} label="Tag" max={40} placeholder="Tag name" value={filters.tag} suggestions={tags} onApply={(tag) => update({ tag: tag?.toLowerCase() })} />
      </div>
    </Drawer>
  );
}

export default function MentionsPage() {
  useTitle('Mentions');
  const [params, setParams] = useSearchParams();
  const search = params.toString();
  const filters = useMemo(() => readFilters(new URLSearchParams(search)), [search]);
  const note = notes[params.get('note') ?? ''];
  const list = useMentionList(filters);
  const bookmark = useBookmark();
  const can = useCan();
  const write = can('mentions.write');
  const navigate = useNavigate();
  const tz = useTimeZone();
  const copy = useCopy();
  const [view, setView] = useState<'table' | 'cards'>(() => (readStored(keys.mentionView) === 'cards' ? 'cards' : 'table'));
  const [more, setMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [tagging, setTagging] = useState<Mention | null>(null);
  const [draft, setDraft] = useState(filters.q ?? '');

  const update = (patch: Partial<MentionFilters>, replace = false) => {
    const next = writeFilters({ ...filters, ...patch });
    setParams(next, { replace });
  };
  const clear = () => setParams(new URLSearchParams());

  useEffect(() => setDraft(filters.q ?? ''), [filters.q]);
  useEffect(() => {
    const q = draft.trim() || undefined;
    if (q === filters.q) return;
    const timer = window.setTimeout(() => setParams(writeFilters({ ...filters, q }), { replace: true }), 450);
    return () => window.clearTimeout(timer);
  }, [draft, filters, setParams]);

  const items = useMemo(() => {
    const seen = new Set<string>();
    return (list.data?.pages ?? []).flatMap((p) => p.items).filter((m) => !seen.has(m.id) && !!seen.add(m.id));
  }, [list.data]);
  const sentinel = useInView<HTMLDivElement>(() => void list.fetchNextPage(), !!list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError && !list.isPlaceholderData);

  const open = (m: Mention) => void navigate(`/mentions/${m.id}`, { state: { from: `/mentions${search ? `?${search}` : ''}` } });
  const active = filterKeys.filter((k) => filters[k] !== undefined);
  const extra = (['discoveryMethod', 'analysisStatus', 'bookmarked', 'topic', 'tag'] as FilterKey[]).filter((k) => filters[k] !== undefined).length;
  const range = toRange(filters);

  const bookmarkButton = (m: Mention) =>
    write ? (
      <IconButton
        size="sm"
        icon={Bookmark}
        label={m.bookmarked_at ? `Remove bookmark from ${mentionTitle(m)}` : `Bookmark ${mentionTitle(m)}`}
        aria-pressed={!!m.bookmarked_at}
        onClick={() => void bookmark.toggle(m, !m.bookmarked_at)}
        className={cn(m.bookmarked_at && 'text-accent-text [&_path]:fill-current')}
      />
    ) : m.bookmarked_at ? (
      <Icon icon={Bookmark} size={16} aria-label="Bookmarked" className="text-accent-text" />
    ) : null;

  const columns: Column<Mention>[] = [
    {
      id: 'mention',
      header: 'Mention',
      className: 'min-w-64 max-w-xl',
      cell: (m) => {
        const source = sourceInfo(m.source);
        return (
          <div className={cn('flex items-start gap-3', m.relevant === false && 'opacity-70')}>
            <IconTile icon={source.icon} size="sm" />
            <div className="min-w-0">
              <motion.span layoutId={`mention-${m.id}`} transition={transitions.shared} className="block">
                <Link to={`/mentions/${m.id}`} state={{ from: `/mentions${search ? `?${search}` : ''}` }} className="line-clamp-2 rounded-sm font-medium text-fg hover:text-accent-text">
                  {mentionTitle(m)}
                </Link>
              </motion.span>
              <p className="mt-0.5 line-clamp-1 text-label text-fg-muted">
                {source.label}
                {m.author && ` · ${m.author}`}
                {foundBySearch(m.discovery_method) && ' · Found by search'}
                {m.relevant === false && ' · Not relevant'}
                {m.tags.map((t) => ` · #${t}`).join('')}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 md:hidden">
                <SentimentChip sentiment={m.sentiment} />
                <span className="text-label text-fg-muted">{formatDate(mentionDate(m), tz)}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    { id: 'sentiment', header: 'Sentiment', hideBelow: 'md', cell: (m) => <SentimentChip sentiment={m.sentiment} /> },
    { id: 'topic', header: 'Topic', hideBelow: 'lg', cell: (m) => (m.topic ? <Badge tone="info">{m.topic}</Badge> : <span className="text-fg-muted">–</span>) },
    { id: 'date', header: 'Date', hideBelow: 'md', className: 'whitespace-nowrap text-label text-fg-soft tabular', cell: (m) => <time dateTime={mentionDate(m)}>{formatDate(mentionDate(m), tz)}</time> },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (m) => (
        <div className="flex items-center justify-end gap-1">
          {write && <IconButton size="sm" icon={Tag} label={`Edit tags for ${mentionTitle(m)}`} onClick={() => setTagging(m)} />}
          {bookmarkButton(m)}
        </div>
      ),
    },
  ];

  const empty = active.length ? (
    <EmptyState title="No mentions match" description="Try removing a filter or widening the dates." action={<Button onClick={clear}>Clear filters</Button>} />
  ) : (
    <EmptyState
      title="No mentions yet"
      description="Mentions appear here after a search finds your tracked words."
      action={
        can('collection.run') ? (
          <CollectButton />
        ) : (
          <Button asChild variant="secondary">
            <Link to="/collection">See collection runs</Link>
          </Button>
        )
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Mentions"
        description="Every mention collected for this workspace, newest first."
        actions={
          <>
            <Button variant="ghost" icon={Link2} onClick={() => void copy(window.location.href, 'Link copied')}>
              Copy link
            </Button>
            {can('exports.write') && (
              <Button variant="secondary" icon={Download} onClick={() => setExporting(true)}>
                Export
              </Button>
            )}
          </>
        }
      />
      {note && (
        <Banner tone="info" className="mb-4" onDismiss={() => setParams(writeFilters(filters), { replace: true })}>
          {note}
        </Banner>
      )}
      <section aria-label="Filters" className="depth-card mb-4 flex flex-col gap-3 rounded-lg p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-[minmax(14rem,1fr)_repeat(3,minmax(9rem,12rem))_auto]">
          <form
            role="search"
            aria-label="Filter mentions"
            className="col-span-2 xl:col-span-1"
            onSubmit={(e) => {
              e.preventDefault();
              update({ q: draft.trim() || undefined }, true);
            }}
          >
            <SearchInput aria-label="Filter mentions by text" placeholder="Filter by text" maxLength={200} value={draft} onChange={(e) => setDraft(e.target.value)} />
          </form>
          <FilterSelect label="Sentiment" all="Any sentiment" value={filters.sentiment} options={sentimentOptions} onChange={(v) => update({ sentiment: v as MentionFilters['sentiment'] })} />
          <FilterSelect label="Source" all="Any source" value={filters.source} options={sourceOptions} onChange={(source) => update({ source })} />
          <DateRangePicker value={range} onChange={(r) => update(fromRange(r))} />
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setMore(true)}>
            More filters{extra > 0 && ` (${extra})`}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Date presets">
            {dateRangePresets.map((p) => {
              const preset = fromRange(presetRange(p.days));
              const selected = filters.from === preset.from && filters.to === preset.to;
              return (
                <Chip key={p.id} selected={selected} onClick={() => update(selected ? fromRange(undefined) : preset)}>
                  {p.label}
                </Chip>
              );
            })}
            <Chip icon={Bookmark} selected={filters.bookmarked === true} onClick={() => update({ bookmarked: filters.bookmarked ? undefined : true })}>
              Bookmarked
            </Chip>
          </div>
          <SegmentedControl
            label="View"
            iconOnly
            value={view}
            onValueChange={(v) => {
              setView(v);
              store(keys.mentionView, v);
            }}
            options={[
              { value: 'table', label: 'Table view', icon: Rows3 },
              { value: 'cards', label: 'Card view', icon: LayoutGrid },
            ]}
          />
        </div>
        {active.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t pt-3" role="group" aria-label="Active filters">
            <AnimatePresence initial={false}>
              {active.map((k) => (
                <motion.span key={k} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={transitions.control}>
                  <Chip selected onRemove={() => update({ [k]: undefined })}>
                    {filterLabel(k, filters[k]!, tz)}
                  </Chip>
                </motion.span>
              ))}
            </AnimatePresence>
            <Button variant="link" size="sm" onClick={clear}>
              Clear all
            </Button>
          </div>
        )}
      </section>

      <h2 className="sr-only">Results</h2>
      <p className="sr-only" aria-live="polite">
        {list.data && !list.isPlaceholderData ? `${plural(items.length, 'mention')} shown` : ''}
      </p>

      {list.error && !list.data ? (
        <Card>
          <ErrorState error={list.error} onRetry={() => void list.refetch()} retrying={list.isFetching} />
        </Card>
      ) : view === 'table' ? (
        <DataTable caption="Mentions" columns={columns} rows={items} rowKey={(m) => m.id} onRowClick={open} loading={list.isPending} refreshing={list.isPlaceholderData} empty={empty} />
      ) : list.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <MentionCardSkeleton key={i} />
          ))}
        </div>
      ) : items.length ? (
        <ul className={cn('grid gap-4 transition-opacity md:grid-cols-2 2xl:grid-cols-3', list.isPlaceholderData && 'opacity-60')} aria-busy={list.isPlaceholderData || undefined}>
          {items.map((m) => (
            <li key={m.id}>
              <MentionCard
                mention={m}
                shared
                timeZone={tz}
                onOpen={() => open(m)}
                onBookmark={write ? (next) => void bookmark.toggle(m, next) : undefined}
                actions={write && <IconButton size="sm" icon={Tag} label={`Edit tags for ${mentionTitle(m)}`} onClick={() => setTagging(m)} />}
              />
            </li>
          ))}
        </ul>
      ) : (
        <Card>{empty}</Card>
      )}

      <div ref={sentinel} className="mt-6 flex flex-col items-center gap-2">
        {list.isFetchNextPageError && <p className="text-label text-negative">More mentions did not load.</p>}
        {list.hasNextPage ? (
          <Button variant="secondary" loading={list.isFetchingNextPage} loadingLabel="Loading more" onClick={() => void list.fetchNextPage()}>
            {list.isFetchNextPageError ? 'Try again' : 'Load more'}
          </Button>
        ) : (
          items.length > 0 && <p className="text-label text-fg-muted">That is every mention{active.length ? ' matching these filters' : ''}.</p>
        )}
      </div>

      <MoreFilters filters={filters} update={update} open={more} onOpenChange={setMore} />
      <TagDialog mention={tagging} onClose={() => setTagging(null)} />
      {can('exports.write') && <ExportDialog open={exporting} onOpenChange={setExporting} filters={filters} />}
    </>
  );
}
