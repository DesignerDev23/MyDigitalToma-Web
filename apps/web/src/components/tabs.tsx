'use client';

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

export function TabList<T extends string>({
  label,
  tabs,
  value,
  onChange,
  idBase,
  vertical,
  className = '',
  tabClassName = 'toggle',
  render,
}: {
  label: string;
  tabs: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  idBase?: string;
  vertical?: boolean;
  className?: string;
  tabClassName?: string;
  render?: (tab: { value: T; label: string }, selected: boolean) => ReactNode;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const fallback = useId();
  const base = idBase ?? fallback;
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((t) => t.value === value);
    const keys: Record<string, number> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowDown: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowUp: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const next = keys[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onChange(tabs[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} aria-orientation={vertical ? 'vertical' : 'horizontal'} className={className} onKeyDown={onKeyDown}>
      {tabs.map((tab, i) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            ref={(node) => {
              refs.current[i] = node;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${tab.value}`}
            aria-selected={selected}
            aria-controls={`${base}-panel-${tab.value}`}
            tabIndex={selected ? 0 : -1}
            className={tabClassName}
            onClick={() => onChange(tab.value)}
          >
            {render ? render(tab, selected) : tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idBase, value, active, children, className }: { idBase: string; value: string; active: boolean; children: ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={`${idBase}-panel-${value}`} aria-labelledby={`${idBase}-tab-${value}`} hidden={!active} tabIndex={0} className={className}>
      {children}
    </div>
  );
}
