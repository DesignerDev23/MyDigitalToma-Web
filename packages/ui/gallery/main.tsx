import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './gallery.css';
import { DensityToggle, InkPanel, Logo, Select, ThemeToggle, UIProvider, cn } from '../src';
import { Controls } from './controls';
import { DataView } from './data-view';
import { Foundations } from './foundations';
import { Overlays } from './overlays';

const nav = [
  { id: 'brand', label: 'Identity' },
  { id: 'colour', label: 'Colour' },
  { id: 'type', label: 'Type' },
  { id: 'depth', label: 'Depth' },
  { id: 'icons', label: 'Icons' },
  { id: 'patterns', label: 'Patterns' },
  { id: 'motion', label: 'Motion' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'inputs', label: 'Inputs' },
  { id: 'overlays', label: 'Overlays' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'states', label: 'States' },
  { id: 'data', label: 'Data' },
  { id: 'product', label: 'Plans and files' },
];

function useActiveSection() {
  const [active, setActive] = useState('brand');
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: '-30% 0px -65% 0px' },
    );
    nav.forEach((n) => {
      const node = document.getElementById(n.id);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, []);
  return active;
}

function Gallery() {
  const active = useActiveSection();
  return (
    <>
      <a href="#main" className="sr-only z-toast rounded-md bg-card p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header className="depth-glass z-nav sticky top-0 border-x-0 border-t-0">
        <div className="page-container flex h-16 max-w-screen-2xl items-center gap-3">
          <Logo />
          <span className="hidden text-label text-fg-muted sm:inline">Design system</span>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden md:block">
              <DensityToggle />
            </div>
            <ThemeToggle />
          </div>
        </div>
        <div className="px-4 pb-2 lg:hidden">
          <Select
            label="Jump to section"
            value={active}
            onValueChange={(id) => document.getElementById(id)?.scrollIntoView()}
            options={nav.map((n) => ({ value: n.id, label: n.label }))}
          />
        </div>
      </header>
      <main id="main">
      <InkPanel fade="corner" className="py-16 md:py-20">
        <div className="page-container max-w-screen-2xl">
          <p className="flex items-center gap-2 text-label font-medium text-fg-soft">
            <span className="signal-dot" data-live="true" aria-hidden="true" /> Living Record
          </p>
          <h1 className="mt-4 max-w-3xl text-display font-bold tracking-tight md:text-hero">The MyDigitalToma design system</h1>
          <p className="mt-5 max-w-xl text-lead text-fg-soft">Tokens, components and motion shared by the website and the app. This gallery runs in development only.</p>
        </div>
      </InkPanel>
      <div className="page-container flex max-w-screen-2xl gap-10 py-12">
        <nav aria-label="Sections" className="sticky top-24 hidden h-fit w-44 shrink-0 lg:block">
          <ul className="flex flex-col border-l">
            {nav.map((n) => (
              <li key={n.id}>
                <a
                  href={`#${n.id}`}
                  aria-current={active === n.id ? 'location' : undefined}
                  className={cn('-ml-px flex min-h-9 items-center border-l-2 pl-4 text-label transition-colors', active === n.id ? 'border-accent font-semibold text-accent-text' : 'border-transparent text-fg-soft hover:text-fg')}
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 flex-1">
          <div className="mb-8 md:hidden">
            <DensityToggle />
          </div>
          <Foundations />
          <Controls />
          <Overlays />
          <DataView />
        </div>
      </div>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UIProvider>
      <Gallery />
    </UIProvider>
  </StrictMode>,
);
