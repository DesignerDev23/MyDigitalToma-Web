import {
  Banner,
  BottomSheet,
  Button,
  cn,
  CommandPalette,
  Dialog,
  Dropdown,
  Icon,
  IconButton,
  Logo,
  NotificationCentre,
  SearchInput,
  ThemeToggle,
  Tooltip,
  useCommandShortcut,
  useTheme,
  type Command,
} from '@mdt/ui';
import { Compass, LifeBuoy, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, Keyboard, Search, Rows3, Building2, ChevronsUpDown, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useEndpoint } from '../api/hooks';
import { ErrorBoundary, ErrorState, PageSkeleton, useOnline } from '../components/states';
import { websiteLink } from '../config';
import { useNotifications } from '../features/notifications/use-notifications';
import { errorMessage } from '../lib/errors';
import { keys, readStored, store } from '../lib/storage';
import { useCan } from '../permissions/gate';
import { roleLabels } from '../permissions/permissions';
import { useSession, useWorkspace } from '../session/session-provider';
import { BillingBanner } from './billing-banner';
import { accountItems, billingItems, breadcrumbsFor, navGroups, type NavGroup } from './navigation';
import { ProductTour } from './tour';

const shortcuts: Array<[string, string]> = [
  ['Ctrl / ⌘ + K', 'Open the command palette'],
  ['/', 'Search mentions'],
  ['[', 'Collapse or expand the sidebar'],
  ['?', 'Show keyboard shortcuts'],
  ['G then D', 'Go to Dashboard'],
  ['G then M', 'Go to Mentions'],
  ['G then I', 'Go to Insights'],
  ['Esc', 'Close a dialog or menu'],
];
const goTo: Record<string, string> = { d: '/', m: '/mentions', i: '/insights' };

const isUnder = (pathname: string, path: string) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`));
const modKey = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K';

function NavGroups({ groups, collapsed, onNavigate }: { groups: NavGroup[]; collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <div key={group.label}>
          <p className={cn('eyebrow mb-1.5 px-3', collapsed && 'sr-only')}>{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const isActive = isUnder(pathname, item.path);
              const link = (
                <Link
                  to={item.path}
                  onClick={onNavigate}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={cn(
                    'h-control-sm relative flex items-center gap-3 rounded-md px-3 font-medium transition-colors',
                    collapsed && 'justify-center px-0',
                    isActive ? 'bg-tint-strong text-fg' : 'text-fg-soft hover:bg-hover hover:text-fg',
                  )}
                >
                  <Icon icon={item.icon} size={18} className={isActive ? 'text-accent-text' : undefined} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {isActive && <span aria-hidden="true" className={cn('signal-dot', collapsed ? 'absolute top-1.5 right-2 size-1.5' : 'ml-auto')} />}
                </Link>
              );
              return <li key={item.path}>{collapsed ? <Tooltip content={item.label} side="right">{link}</Tooltip> : link}</li>;
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function SearchForm({ className, onDone }: { className?: string; onDone?: () => void }) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  return (
    <form
      role="search"
      data-tour="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim().slice(0, 200);
        if (!q) return;
        void navigate(`/mentions?q=${encodeURIComponent(q)}`);
        onDone?.();
      }}
    >
      <SearchInput id={onDone ? undefined : 'global-search'} autoFocus={!!onDone} aria-label="Search mentions" placeholder="Search mentions" maxLength={200} value={value} onChange={(e) => setValue(e.target.value)} className="rounded-full bg-subtle" />
    </form>
  );
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, workspaces, selectWorkspace, logout } = useSession();
  const workspace = useWorkspace();
  const can = useCan();
  const theme = useTheme();
  const online = useOnline();
  const organization = useEndpoint('organization', {}, { staleTime: 60_000 });
  const subscription = useEndpoint('subscription', {}, { staleTime: 60_000 });
  const usage = useEndpoint('usage', {}, { staleTime: 60_000 });
  const notifications = useNotifications();

  const [collapsed, setCollapsed] = useState(() => readStored(keys.sidebar) === 'collapsed');
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [more, setMore] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [tour, setTour] = useState(() => !readStored(keys.tour));

  const toggleSidebar = useCallback(() => {
    setCollapsed((c) => {
      store(keys.sidebar, c ? 'open' : 'collapsed');
      return !c;
    });
  }, []);
  const closeTour = useCallback(() => {
    store(keys.tour, '1');
    setTour(false);
  }, []);
  useCommandShortcut(() => setPalette((p) => !p));

  useEffect(() => {
    let leader = false;
    let timer = 0;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.closest?.('[role="dialog"],[role="menu"],[role="listbox"]')) return;
      if (leader) {
        leader = false;
        const to = goTo[event.key.toLowerCase()];
        if (to) void navigate(to);
        return;
      }
      if (event.key === '?') setHelp(true);
      else if (event.key === '[') toggleSidebar();
      else if (event.key === '/') {
        event.preventDefault();
        const input = document.getElementById('global-search');
        if (input?.getClientRects().length) input.focus();
        else setMobileSearch(true);
      } else if (event.key === 'g') {
        leader = true;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => (leader = false), 1200);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [navigate, toggleSidebar]);

  const groups = useMemo(() => navGroups.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || can(i.permission)) })).filter((g) => g.items.length), [can]);
  const crumbs = breadcrumbsFor(location.pathname);
  const orgName = organization.data?.brand_name || organization.data?.name || workspace.name;

  const switchTo = useCallback(
    (id: string) => {
      if (id === workspace.id) return;
      selectWorkspace(id);
      void navigate('/');
    },
    [navigate, selectWorkspace, workspace.id],
  );

  const commands = useMemo<Command[]>(() => {
    const go = (path: string) => () => void navigate(path);
    return [
      ...groups.flatMap((g) => g.items.map((i) => ({ id: i.path, label: i.label, group: g.label, icon: i.icon, keywords: i.keywords, onSelect: go(i.path) }))),
      ...billingItems.filter((i) => !i.permission || can(i.permission)).map((i) => ({ id: i.path, label: i.label, group: 'Billing', icon: i.icon, keywords: i.keywords, onSelect: go(i.path) })),
      ...accountItems.map((i) => ({ id: i.path, label: i.label, group: 'Account', icon: i.icon, keywords: i.keywords, onSelect: go(i.path) })),
      ...workspaces.filter((w) => w.id !== workspace.id && w.status === 'active').map((w) => ({ id: w.id, label: `Switch to ${w.name}`, group: 'Workspaces', icon: Building2, onSelect: () => switchTo(w.id) })),
      { id: 'new-workspace', label: 'Create a workspace', group: 'Workspaces', icon: Plus, onSelect: go('/workspaces?new=1') },
      { id: 'theme', label: theme.resolvedTheme === 'dark' ? 'Use light theme' : 'Use dark theme', group: 'Preferences', icon: Moon, onSelect: () => theme.setTheme(theme.resolvedTheme === 'dark' ? 'light' : 'dark') },
      { id: 'density', label: theme.density === 'compact' ? 'Comfortable layout' : 'Compact layout', group: 'Preferences', icon: Rows3, onSelect: () => theme.setDensity(theme.density === 'compact' ? 'comfortable' : 'compact') },
      { id: 'tour', label: 'Take the product tour', group: 'Help', icon: Compass, onSelect: () => setTour(true) },
      { id: 'keys', label: 'Keyboard shortcuts', group: 'Help', icon: Keyboard, shortcut: '?', onSelect: () => setHelp(true) },
      { id: 'help', label: 'Help centre', group: 'Help', icon: LifeBuoy, onSelect: () => window.open(websiteLink('/help'), '_blank', 'noopener') },
      { id: 'logout', label: 'Sign out', group: 'Account', icon: LogOut, onSelect: () => void logout() },
    ];
  }, [groups, can, workspaces, workspace.id, switchTo, navigate, theme, logout]);

  const initials = (user?.fullName ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const shellError = organization.error ?? subscription.error ?? usage.error;
  const tabs = [
    { path: '/', label: 'Overview' },
    { path: '/mentions', label: 'Mentions' },
    { path: '/insights', label: 'Insights' },
  ]
    .map((t) => ({ ...t, icon: navGroups[0]!.items.find((i) => i.path === t.path)!.icon }))
    .filter((t) => groups.some((g) => g.items.some((i) => i.path === t.path)));

  if (organization.data && !organization.data.onboarding_completed_at && can('org.update') && !location.pathname.startsWith('/billing')) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <a href="#main" className="sr-only z-toast rounded-md bg-accent px-4 py-3 font-medium text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>

      <aside data-theme="dark" data-surface="ink" data-tour="nav" className={cn('ink-sidebar fixed inset-y-0 left-0 z-nav hidden flex-col border-r transition-[width] duration-300 lg:flex', collapsed ? 'w-19' : 'w-64')}>
        <div className={cn('flex h-16 shrink-0 items-center px-5', collapsed && 'justify-center px-0')}>
          <Link to="/" aria-label="MyDigitalToma dashboard" className="rounded-sm">
            <Logo variant={collapsed ? 'symbol' : 'full'} className={collapsed ? 'size-8' : 'h-7'} />
          </Link>
        </div>
        <nav aria-label="Main" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 pt-2 pb-6">
          <NavGroups groups={groups} collapsed={collapsed} />
        </nav>
        <div className={cn('flex shrink-0 items-center gap-2 border-t p-3', collapsed ? 'justify-center' : 'justify-between pl-5')}>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-label font-semibold text-fg">{subscription.data?.plan_name ?? workspace.name}</p>
              <p className="text-label text-fg-muted">{roleLabels[workspace.role]}</p>
            </div>
          )}
          <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} shortcut="[" side="right">
            <IconButton size="sm" icon={collapsed ? PanelLeftOpen : PanelLeftClose} label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} onClick={toggleSidebar} />
          </Tooltip>
        </div>
      </aside>

      <div className={cn('flex min-h-dvh min-w-0 flex-col transition-[padding] duration-300', collapsed ? 'lg:pl-19' : 'lg:pl-64')}>
        <header className="depth-glass sticky top-0 z-sticky flex h-16 items-center gap-2 border-x-0 border-t-0 px-3 shadow-none sm:px-5 lg:px-8">
          <Link to="/" aria-label="MyDigitalToma dashboard" className="grid size-11 shrink-0 place-items-center rounded-md lg:hidden">
            <Logo variant="symbol" className="size-7" />
          </Link>
          <Dropdown
            align="start"
            header="Workspaces"
            trigger={
              <button type="button" data-tour="workspace" aria-label={`Workspace: ${orgName}. Switch workspace`} className="h-control flex min-w-0 items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-hover">
                <span aria-hidden="true" className="hidden size-8 shrink-0 place-items-center rounded-sm bg-accent font-display text-label font-semibold text-on-accent sm:grid">
                  {orgName.charAt(0).toUpperCase()}
                </span>
                <span className="truncate font-semibold text-fg sm:max-w-48">{orgName}</span>
                <Icon icon={ChevronsUpDown} size={16} className="text-fg-muted" />
              </button>
            }
            items={[
              ...workspaces.map((w) => ({
                label: w.status === 'active' ? w.name : `${w.name} (suspended)`,
                icon: Building2,
                selected: w.id === workspace.id,
                disabled: w.status !== 'active',
                onSelect: () => switchTo(w.id),
              })),
              'separator',
              { label: 'All workspaces', onSelect: () => void navigate('/workspaces') },
              { label: 'Create workspace', icon: Plus, onSelect: () => void navigate('/workspaces?new=1') },
            ]}
          />
          {can('mentions.read') && <SearchForm className="mx-auto hidden w-full max-w-md px-4 md:block" />}
          <div className={cn('ml-auto flex shrink-0 items-center gap-0.5', can('mentions.read') && 'md:ml-0')}>
            {can('mentions.read') && (
              <span data-tour="search" className="md:hidden">
                <IconButton icon={Search} label="Search mentions" aria-expanded={mobileSearch} onClick={() => setMobileSearch((s) => !s)} />
              </span>
            )}
            <button type="button" onClick={() => setPalette(true)} aria-label="Open command palette" aria-keyshortcuts="Control+K Meta+K" className="h-control-sm mr-1 hidden items-center gap-2 rounded-md border px-2.5 text-label text-fg-muted transition-colors hover:bg-hover hover:text-fg xl:flex">
              <span>Jump to</span>
              <kbd className="font-sans">{modKey}</kbd>
            </button>
            <span data-tour="notifications">
              <NotificationCentre
                items={notifications.items}
                onSelect={(item) => notifications.open(item.id)}
                onMarkAllRead={notifications.markAll}
                markingAll={notifications.marking}
                loading={notifications.query.isPending}
                error={notifications.query.error ? errorMessage(notifications.query.error) : undefined}
                onRetry={() => void notifications.query.refetch()}
                footer={
                  <Link to="/notifications" className="h-control-sm flex items-center justify-center rounded-sm text-label font-medium text-accent-text hover:bg-hover">
                    See all notifications
                  </Link>
                }
              />
            </span>
            <span className="hidden sm:block">
              <ThemeToggle />
            </span>
            <Dropdown
              header={
                <span className="flex max-w-60 flex-col">
                  <span className="truncate font-semibold text-fg">{user?.fullName}</span>
                  <span className="truncate">{user?.email}</span>
                </span>
              }
              trigger={
                <button type="button" data-tour="account" aria-label="Account menu" className="size-control grid place-items-center rounded-full transition-colors hover:bg-hover">
                  <span className="grid size-8 place-items-center rounded-full border border-border-strong bg-tint text-label font-semibold text-accent-text">{initials}</span>
                </button>
              }
              items={[
                ...accountItems.map((i) => ({ label: i.label, icon: i.icon, onSelect: () => void navigate(i.path) })),
                'separator',
                { label: theme.resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme', icon: Moon, onSelect: () => theme.setTheme(theme.resolvedTheme === 'dark' ? 'light' : 'dark') },
                { label: theme.density === 'compact' ? 'Comfortable layout' : 'Compact layout', icon: Rows3, onSelect: () => theme.setDensity(theme.density === 'compact' ? 'comfortable' : 'compact') },
                { label: 'Product tour', icon: Compass, onSelect: () => setTour(true) },
                { label: 'Keyboard shortcuts', icon: Keyboard, shortcut: '?', onSelect: () => setHelp(true) },
                { label: 'Help centre', icon: LifeBuoy, onSelect: () => window.open(websiteLink('/help'), '_blank', 'noopener') },
                'separator',
                { label: 'Sign out', icon: LogOut, onSelect: () => void logout() },
              ]}
            />
          </div>
        </header>
        {mobileSearch && <SearchForm className="sticky top-16 z-sticky border-b bg-card p-3 md:hidden" onDone={() => setMobileSearch(false)} />}

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-360 flex-1 px-4 pt-5 pb-28 outline-none sm:px-6 lg:px-8 lg:pb-12">
          <nav aria-label="Breadcrumb" className="mb-4">
            <ol className="flex flex-wrap items-center gap-1 text-label text-fg-muted">
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex items-center gap-1">
                  {i > 0 && <Icon icon={ChevronRight} size={14} />}
                  {c.path ? (
                    <Link to={c.path} className="rounded-sm hover:text-fg hover:underline">
                      {c.label}
                    </Link>
                  ) : i === crumbs.length - 1 ? (
                    <span aria-current="page" className="font-medium text-fg-soft">
                      {c.label}
                    </span>
                  ) : (
                    <span>{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          {!online && (
            <Banner tone="warning" title="You are offline" className="mb-6">
              What you see may be out of date. We will refresh when you reconnect.
            </Banner>
          )}
          {!location.pathname.startsWith('/billing') && <BillingBanner subscription={subscription.data} timeZone={organization.data?.timezone} />}
          {organization.error && !organization.data ? (
            <ErrorState error={organization.error} onRetry={() => void organization.refetch()} retrying={organization.isFetching} />
          ) : (
            <>
              {shellError && online && (
                <Banner
                  tone="error"
                  className="mb-6"
                  action={
                    <Button size="sm" variant="secondary" onClick={() => void Promise.all([subscription.refetch(), usage.refetch(), organization.refetch()])}>
                      Try again
                    </Button>
                  }
                >
                  Some workspace details did not load. {errorMessage(shellError)}
                </Banner>
              )}
              <ErrorBoundary key={workspace.id} resetKey={location.pathname}>
                <Suspense fallback={<PageSkeleton />}>
                  <motion.div key={location.pathname} initial={{ opacity: location.pathname.startsWith('/mentions/') ? 1 : 0, y: location.pathname.startsWith('/mentions/') ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                    <Outlet />
                  </motion.div>
                </Suspense>
              </ErrorBoundary>
            </>
          )}
        </main>
      </div>

      <nav aria-label="Quick navigation" data-tour="nav" className="depth-glass safe-bottom fixed inset-x-2 bottom-2 z-nav grid grid-cols-4 rounded-xl lg:hidden">
        {tabs.map((t) => (
          <NavLink key={t.path} to={t.path} end={t.path === '/'} className={({ isActive }) => cn('relative flex min-h-15 flex-col items-center justify-center gap-1 rounded-lg text-label font-medium', isActive ? 'text-accent-text' : 'text-fg-soft hover:text-fg')}>
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden="true" className="signal-dot absolute top-1.5" />}
                <Icon icon={t.icon} />
                {t.label}
              </>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMore(true)} className="flex min-h-15 flex-col items-center justify-center gap-1 rounded-lg text-label font-medium text-fg-soft hover:text-fg">
          <Icon icon={Menu} />
          More
        </button>
      </nav>
      <BottomSheet open={more} onOpenChange={setMore} title="Menu">
        <nav aria-label="All pages" className="flex flex-col gap-5">
          <Button
            variant="secondary"
            icon={Search}
            onClick={() => {
              setMore(false);
              setPalette(true);
            }}
          >
            Jump to a page or action
          </Button>
          <NavGroups groups={groups} onNavigate={() => setMore(false)} />
        </nav>
      </BottomSheet>

      <CommandPalette open={palette} onOpenChange={setPalette} commands={commands} onSearch={can('mentions.read') ? (q) => void navigate(`/mentions?q=${encodeURIComponent(q.slice(0, 200))}`) : undefined} placeholder="Jump to a page or search mentions" />
      <Dialog open={help} onOpenChange={setHelp} size="sm" title="Keyboard shortcuts">
        <dl className="divide-y">
          {shortcuts.map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-4 py-2.5">
              <dt>{label}</dt>
              <dd>
                <kbd className="rounded-sm border bg-subtle px-2 py-1 font-sans text-label whitespace-nowrap text-fg">{key}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </Dialog>
      <ProductTour open={tour} onClose={closeTour} />
    </div>
  );
}
