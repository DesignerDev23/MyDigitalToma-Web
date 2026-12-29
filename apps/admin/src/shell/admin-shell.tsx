import { Banner, BottomSheet, Button, cn, CommandPalette, Dropdown, Icon, IconButton, Logo, ThemeToggle, Tooltip, useCommandShortcut, useTheme, type Command } from '@mdt/ui';
import { Breadcrumbs, NavGroups, SkipLink } from '@mdt/ui/app';
import { Building2, ExternalLink, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Rows3, Search, User } from 'lucide-react';
import { motion } from 'motion/react';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useEndpoint } from '../api/hooks';
import { useDebounced } from '../components/pickers';
import { ErrorBoundary, PageSkeleton, useOnline } from '../components/states';
import { config } from '../config';
import { errorMessage } from '../lib/errors';
import { keys, readStored, store } from '../lib/storage';
import { useCan } from '../permissions/gate';
import { roleLabels } from '../permissions/permissions';
import { useSession, useStaff } from '../session/session-provider';
import { accountItem, breadcrumbsFor, isActivePath, navGroups } from './navigation';

const modKey = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K';

function Palette({ open, onOpenChange, commands }: { open: boolean; onOpenChange: (o: boolean) => void; commands: Command[] }) {
  const navigate = useNavigate();
  const access = useCan();
  const [query, setQuery] = useState('');
  const q = useDebounced(query.slice(0, 120), 250);
  const enabled = open && q.length > 0;
  const orgs = useEndpoint('searchOrganizations', { query: { q, limit: 6 } }, { enabled, keepPrevious: true });
  const users = useEndpoint('searchUsers', { query: { q, limit: 6 } }, { enabled, keepPrevious: true });
  const detail = access.call('user');
  const results = useMemo<Command[]>(() => {
    if (!enabled) return [];
    return [
      ...(orgs.data ?? []).map((o) => ({ id: `o-${o.id}`, label: o.name, group: 'Workspaces', icon: Building2, onSelect: () => void navigate(`/workspaces/${o.id}`) })),
      ...(users.data ?? []).map((u) => ({ id: `u-${u.id}`, label: u.full_name ? `${u.full_name} · ${u.email}` : u.email, group: 'Users', icon: User, onSelect: () => void navigate(detail ? `/users/${u.id}` : `/users?q=${encodeURIComponent(u.email)}`) })),
    ];
  }, [enabled, orgs.data, users.data, navigate, detail]);
  const failure = orgs.error ?? users.error;
  return <CommandPalette open={open} onOpenChange={onOpenChange} commands={commands} results={results} onQueryChange={setQuery} loading={enabled && (orgs.isFetching || users.isFetching)} error={enabled && failure ? errorMessage(failure) : undefined} placeholder="Search workspaces, users and pages" />;
}

export function AdminShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useSession();
  const staff = useStaff();
  const access = useCan();
  const theme = useTheme();
  const online = useOnline();
  const [collapsed, setCollapsed] = useState(() => readStored(keys.sidebar) === 'collapsed');
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);

  const toggleSidebar = useCallback(() => {
    setCollapsed((c) => {
      store(keys.sidebar, c ? 'open' : 'collapsed');
      return !c;
    });
  }, []);
  useCommandShortcut(() => setPalette((p) => !p));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '[' || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.closest?.('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]')) return;
      toggleSidebar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebar]);

  const groups = useMemo(() => navGroups.map((g) => ({ ...g, items: g.items.filter((i) => access.call(i.call)) })).filter((g) => g.items.length), [access]);
  const flipTheme = useCallback(() => theme.setTheme(theme.resolvedTheme === 'dark' ? 'light' : 'dark'), [theme]);
  const flipDensity = useCallback(() => theme.setDensity(theme.density === 'compact' ? 'comfortable' : 'compact'), [theme]);
  const commands = useMemo<Command[]>(
    () => [
      ...groups.flatMap((g) => g.items.map((i) => ({ id: i.path, label: i.label, group: g.label, icon: i.icon, keywords: i.keywords, onSelect: () => void navigate(i.path) }))),
      { id: 'account', label: 'Account', group: 'You', icon: accountItem.icon, onSelect: () => void navigate('/account') },
      { id: 'theme', label: theme.resolvedTheme === 'dark' ? 'Use light theme' : 'Use dark theme', group: 'You', icon: Moon, onSelect: flipTheme },
      { id: 'density', label: theme.density === 'compact' ? 'Comfortable layout' : 'Compact layout', group: 'You', icon: Rows3, onSelect: flipDensity },
      { id: 'logout', label: 'Sign out', group: 'You', icon: LogOut, onSelect: () => void logout() },
    ],
    [groups, navigate, theme.resolvedTheme, theme.density, flipTheme, flipDensity, logout],
  );

  const initials = staff.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  const quick = [navGroups[0]!.items[0]!, navGroups[1]!.items[0]!, navGroups[1]!.items[1]!];

  return (
    <div className="min-h-dvh bg-canvas">
      <SkipLink />
      <aside data-theme="dark" data-surface="ink" className={cn('ink-sidebar fixed inset-y-0 left-0 z-nav hidden flex-col border-r transition-[width] duration-300 lg:flex', collapsed ? 'w-19' : 'w-60')}>
        <div className={cn('flex h-14 shrink-0 items-center gap-2 px-5', collapsed && 'justify-center px-0')}>
          <Link to="/" aria-label="Admin dashboard" className="rounded-sm">
            <Logo variant={collapsed ? 'symbol' : 'full'} className={collapsed ? 'size-8' : 'h-6'} />
          </Link>
          {!collapsed && <span className="rounded-sm bg-tint-strong px-1.5 py-0.5 text-label font-semibold text-fg">Admin</span>}
        </div>
        <nav aria-label="Main" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 pt-2 pb-6">
          <NavGroups groups={groups} collapsed={collapsed} isActive={isActivePath} />
        </nav>
        <div className={cn('flex shrink-0 items-center gap-2 border-t p-3', collapsed ? 'justify-center' : 'justify-between pl-5')}>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-label font-semibold text-fg">{staff.fullName}</p>
              <p className="text-label text-fg-muted">{roleLabels[staff.role]}</p>
            </div>
          )}
          <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} shortcut="[" side="right">
            <IconButton size="sm" icon={collapsed ? PanelLeftOpen : PanelLeftClose} label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} onClick={toggleSidebar} />
          </Tooltip>
        </div>
      </aside>

      <div className={cn('flex min-h-dvh min-w-0 flex-col transition-[padding] duration-300', collapsed ? 'lg:pl-19' : 'lg:pl-60')}>
        <header className="depth-glass sticky top-0 z-sticky flex h-14 items-center gap-2 border-x-0 border-t-0 px-3 shadow-none sm:px-5">
          <Link to="/" aria-label="Admin dashboard" className="grid size-11 shrink-0 place-items-center rounded-md lg:hidden">
            <Logo variant="symbol" className="size-7" />
          </Link>
          <button type="button" onClick={() => setPalette(true)} aria-keyshortcuts="Control+K Meta+K" className="h-control-sm flex min-w-0 flex-1 items-center gap-2 rounded-full border bg-subtle px-3 text-label text-fg-muted transition-colors hover:text-fg sm:max-w-md">
            <Icon icon={Search} size={16} />
            <span className="truncate">Search workspaces and users</span>
            <kbd className="ml-auto hidden font-sans sm:block">{modKey}</kbd>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-0.5">
            <span className="hidden sm:block">
              <ThemeToggle />
            </span>
            <Dropdown
              header={
                <span className="flex max-w-60 flex-col">
                  <span className="truncate font-semibold text-fg">{staff.fullName}</span>
                  <span className="truncate">{staff.email}</span>
                  <span>{roleLabels[staff.role]}</span>
                </span>
              }
              trigger={
                <button type="button" aria-label="Account menu" className="size-control grid place-items-center rounded-full transition-colors hover:bg-hover">
                  <span className="grid size-8 place-items-center rounded-full border border-border-strong bg-tint text-label font-semibold text-accent-text">{initials}</span>
                </button>
              }
              items={[
                { label: 'Account', icon: accountItem.icon, onSelect: () => void navigate('/account') },
                { label: 'Open customer app', icon: ExternalLink, onSelect: () => window.open(config.appUrl, '_blank', 'noopener') },
                'separator',
                { label: theme.resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme', icon: Moon, onSelect: flipTheme },
                { label: theme.density === 'compact' ? 'Comfortable layout' : 'Compact layout', icon: Rows3, onSelect: flipDensity },
                'separator',
                { label: 'Sign out', icon: LogOut, onSelect: () => void logout() },
              ]}
            />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-400 min-w-0 flex-1 px-4 pt-4 pb-28 outline-none sm:px-6 lg:pb-10">
          <Breadcrumbs items={breadcrumbsFor(location.pathname)} />
          {!online && (
            <Banner tone="warning" title="You are offline" className="mb-5">
              What you see may be out of date.
            </Banner>
          )}
          <ErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<PageSkeleton />}>
              <motion.div key={location.pathname} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                <Outlet />
              </motion.div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <nav aria-label="Quick navigation" className="depth-glass safe-bottom fixed inset-x-2 bottom-2 z-nav grid grid-cols-4 rounded-xl lg:hidden">
        {quick.map((t) => (
          <NavLink key={t.path} to={t.path} end={t.path === '/'} className={({ isActive }) => cn('relative flex min-h-15 min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-label font-medium', isActive ? 'text-accent-text' : 'text-fg-soft hover:text-fg')}>
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden="true" className="signal-dot absolute top-1.5" />}
                <Icon icon={t.icon} />
                <span className="max-w-full truncate">{t.label}</span>
              </>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMenu(true)} className="flex min-h-15 flex-col items-center justify-center gap-1 rounded-lg text-label font-medium text-fg-soft hover:text-fg">
          <Icon icon={Menu} />
          More
        </button>
      </nav>
      <BottomSheet open={menu} onOpenChange={setMenu} title="Menu">
        <nav aria-label="All pages" className="flex flex-col gap-5">
          <Button
            variant="secondary"
            icon={Search}
            onClick={() => {
              setMenu(false);
              setPalette(true);
            }}
          >
            Search workspaces and users
          </Button>
          <NavGroups groups={[...groups, { label: 'You', items: [accountItem] }]} isActive={isActivePath} onNavigate={() => setMenu(false)} />
        </nav>
      </BottomSheet>
      <Palette open={palette} onOpenChange={setPalette} commands={commands} />
    </div>
  );
}
