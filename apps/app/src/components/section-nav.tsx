import { cn, Icon, transitions } from '@mdt/ui';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import type { NavItem } from '../shell/navigation';

/** Route tabs for a group of related pages. */
export function SectionNav({ id, label, items }: { id: string; label: string; items: NavItem[] }) {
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
