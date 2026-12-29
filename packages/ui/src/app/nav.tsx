import { ChevronRight, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Icon } from '../components/icon';
import { Tooltip } from '../components/overlay';
import { cn } from '../lib/cn';
import { transitions } from '../motion/presets';

export interface NavLinkItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

export const isUnder = (pathname: string, path: string) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`));

export function SkipLink() {
  return (
    <a href="#main" className="sr-only z-toast rounded-md bg-accent px-4 py-3 font-medium text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
      Skip to content
    </a>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; path?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex flex-wrap items-center gap-1 text-label text-fg-muted">
        {items.map((c, i) => (
          <li key={c.label} className="flex items-center gap-1">
            {i > 0 && <Icon icon={ChevronRight} size={14} />}
            {c.path ? (
              <Link to={c.path} className="rounded-sm hover:text-fg hover:underline">
                {c.label}
              </Link>
            ) : i === items.length - 1 ? (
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
  );
}

export function NavGroups({ groups, collapsed, onNavigate, isActive: active = isUnder }: { groups: Array<{ label: string; items: NavLinkItem[] }>; collapsed?: boolean; onNavigate?: () => void; isActive?: (pathname: string, path: string) => boolean }) {
  const { pathname } = useLocation();
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <div key={group.label}>
          <p className={cn('eyebrow mb-1.5 px-3', collapsed && 'sr-only')}>{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const isActive = active(pathname, item.path);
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

/** Route tabs for a group of related pages. */
export function SectionNav({ id, label, items }: { id: string; label: string; items: NavLinkItem[] }) {
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const box = nav.current;
    const active = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (box && active) box.scrollLeft = active.offsetLeft - (box.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);
  return (
    <nav ref={nav} aria-label={label} className="relative mb-6 overflow-x-auto overflow-y-hidden border-b [scrollbar-width:none]">
      <ul className="flex gap-1">
        {items.map((item) => (
          <li key={item.path}>
            <NavLink
              to={item.path}
              end={item.path === items[0]?.path}
              className={({ isActive }) => cn('h-control relative flex items-center gap-2 rounded-t-sm px-4 font-medium whitespace-nowrap transition-colors hover:bg-hover focus-visible:-outline-offset-2', isActive ? 'text-accent-text' : 'text-fg-muted hover:text-fg')}
            >
              {({ isActive }) => (
                <>
                  <Icon icon={item.icon} size={16} />
                  {item.label}
                  {isActive && <motion.span aria-hidden="true" layoutId={`${id}-tab`} transition={transitions.indicator} className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" />}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
