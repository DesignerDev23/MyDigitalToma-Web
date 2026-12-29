'use client';

import { ChevronDown, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { loginUrl } from '../lib/links';
import { NavLink, SignupLink } from './app-links';
import { buttonClass } from './button-class';
import { SiteIcon, Tile } from './icons';

export interface NavItem {
  slug: string;
  name: string;
  short: string;
}

const navItem = 'inline-flex h-11 items-center gap-1 rounded-md px-3 font-medium text-fg-soft hover:bg-hover hover:text-fg data-active:text-fg aria-expanded:bg-hover aria-expanded:text-fg';

function MegaMenu({ label, base, items, feature, open, onOpenChange }: { label: string; base: string; items: NavItem[]; feature: ReactNode; open: boolean; onOpenChange: (open: boolean) => void }) {
  const id = useId();
  const root = useRef<HTMLLIElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) onOpenChange(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open, onOpenChange]);

  const links = () => Array.from(root.current?.querySelectorAll<HTMLAnchorElement>(`[data-panel] a`) ?? []);

  const onKeyDown = (e: KeyboardEvent<HTMLLIElement>) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      onOpenChange(false);
      trigger.current?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
    const onTrigger = e.target === trigger.current;
    if (onTrigger && e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (!open) {
      onOpenChange(true);
      requestAnimationFrame(() => links()[0]?.focus());
      return;
    }
    const list = links();
    const index = list.indexOf(document.activeElement as HTMLAnchorElement);
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : e.key === 'ArrowDown' ? (index + 1) % list.length : (index - 1 + list.length) % list.length;
    list[next]?.focus();
  };

  return (
    <li
      ref={root}
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        if (open && e.relatedTarget && !root.current?.contains(e.relatedTarget as Node)) onOpenChange(false);
      }}
    >
      <button ref={trigger} type="button" className={navItem} aria-expanded={open} aria-controls={id} data-active={pathname.startsWith(base) || undefined} onClick={() => onOpenChange(!open)}>
        {label}
        <ChevronDown aria-hidden="true" size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} data-panel="" hidden={!open} className="absolute inset-x-[clamp(16px,4vw,40px)] top-full pt-3">
        <div>
          <div className="depth-modal-glass grid grid-cols-12 gap-3 rounded-xl p-3">
            <ul className="col-span-8 grid grid-cols-2 gap-1 rounded-lg bg-card p-3">
              {items.map((item) => (
                <li key={item.slug}>
                  <Link href={`${base}/${item.slug}`} onClick={() => onOpenChange(false)} aria-current={pathname === `${base}/${item.slug}` ? 'page' : undefined} className="flex items-start gap-3 rounded-md p-3 hover:bg-hover aria-[current=page]:bg-tint">
                    <Tile name={item.slug} />
                    <span>
                      <span className="block font-display font-semibold text-fg">{item.name}</span>
                      <span className="mt-0.5 block text-label text-fg-muted">{item.short}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div data-theme="dark" data-surface="ink" className="brand-gradient col-span-4 flex flex-col justify-between gap-6 rounded-lg p-6" onClick={(e) => (e.target as HTMLElement).closest('a') && onOpenChange(false)}>
              {feature}
              <Link href={base} className="inline-flex min-h-11 items-center gap-2 self-start rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover">
                All {label.toLowerCase()} <SiteIcon name="arrow" size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

export function SiteHeader({ logo, theme, features, solutions }: { logo: ReactNode; theme: ReactNode; features: NavItem[]; solutions: NavItem[] }) {
  const [menu, setMenu] = useState<'features' | 'solutions' | null>(null);
  const [mobile, setMobile] = useState(false);
  const pathname = usePathname();
  const mobileId = useId();
  const burger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenu(null);
    setMobile(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobile) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobile(false);
        burger.current?.focus();
      }
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [mobile]);

  const plain = [
    ['/how-it-works', 'How it works'],
    ['/pricing', 'Pricing'],
    ['/help', 'Help'],
  ] as const;

  const menuToggle = (name: 'features' | 'solutions') => (open: boolean) => setMenu((m) => (open ? name : m === name ? null : m));

  return (
    <header className="pointer-events-none sticky top-0 z-nav h-20">
      <div className="page-container pointer-events-auto relative pt-3">
        <div className="depth-glass flex h-16 items-center gap-2 rounded-xl pr-2.5 pl-4">
          <Link href="/" aria-label="MyDigitalToma home" className="mr-auto flex min-h-11 items-center rounded-sm xl:mr-4">
            {logo}
          </Link>
          <nav aria-label="Main" className="hidden xl:block">
            <ul className="flex items-center gap-0.5">
              <MegaMenu
                label="Features"
                base="/features"
                items={features}
                open={menu === 'features'}
                onOpenChange={menuToggle('features')}
                feature={
                  <div>
                    <p className="eyebrow flex items-center gap-2">
                      <span className="signal-dot" data-live="true" aria-hidden="true" /> Product
                    </p>
                    <p className="mt-3 font-display text-section font-semibold text-fg">From first mention to final report.</p>
                    <p className="mt-3 text-body text-fg-soft">Every feature page has a sample you can try.</p>
                  </div>
                }
              />
              <MegaMenu
                label="Solutions"
                base="/solutions"
                items={solutions}
                open={menu === 'solutions'}
                onOpenChange={menuToggle('solutions')}
                feature={
                  <div>
                    <p className="eyebrow flex items-center gap-2">
                      <span className="signal-dot" aria-hidden="true" /> Workflows
                    </p>
                    <p className="mt-3 font-display text-section font-semibold text-fg">Built around how your team works.</p>
                    <p className="mt-3 text-body text-fg-soft">Step through a typical workflow for each kind of organisation.</p>
                  </div>
                }
              />
              {plain.map(([href, label]) => (
                <li key={href}>
                  <NavLink href={href} className={navItem}>
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2 xl:ml-auto">
            <a href={loginUrl()} className={`${navItem} max-sm:hidden`}>
              Sign in
            </a>
            {theme}
            <SignupLink src="header" className="px-3 whitespace-nowrap sm:px-4 max-sm:text-label" />
            <button
              ref={burger}
              type="button"
              className="grid size-11 place-items-center rounded-md text-fg hover:bg-hover xl:hidden"
              aria-expanded={mobile}
              aria-controls={mobileId}
              aria-label={mobile ? 'Close menu' : 'Open menu'}
              onClick={() => setMobile((v) => !v)}
            >
              {mobile ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
            </button>
          </div>
        </div>

        <nav id={mobileId} aria-label="Mobile" hidden={!mobile} className="depth-modal-glass mt-2 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-xl p-1.5 xl:hidden">
          <div className="rounded-lg bg-modal p-4">
            <ul className="flex flex-col">
              {plain.map(([href, label]) => (
                <li key={href}>
                  <NavLink href={href} className="flex min-h-11 items-center font-display font-semibold text-fg">
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
            {(
              [
                ['/features', 'Features', features],
                ['/solutions', 'Solutions', solutions],
              ] as const
            ).map(([base, label, items]) => (
              <div key={base} className="mt-4 border-t pt-4">
                <NavLink href={base} className="flex min-h-11 items-center justify-between font-display font-semibold text-fg">
                  {label}
                  <span className="text-label font-sans font-medium text-accent-text">Overview</span>
                </NavLink>
                <ul className="grid gap-x-3 sm:grid-cols-2">
                  {items.map((item) => (
                    <li key={item.slug}>
                      <NavLink href={`${base}/${item.slug}`} className="flex min-h-11 items-center gap-3 rounded-md text-fg-soft hover:text-fg">
                        <SiteIcon name={item.slug} size={18} className="text-accent-text" />
                        {item.name}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="mt-4 grid gap-2 border-t pt-4 sm:hidden">
              <a href={loginUrl()} className={buttonClass('secondary')}>
                Sign in
              </a>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
