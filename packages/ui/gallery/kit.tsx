import type { ReactNode } from 'react';
import { cn } from '../src';

export function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={cn('scroll-mt-32 border-t border-border-warm py-10 lg:scroll-mt-20 lg:py-12', id === 'brand' && 'border-t-0 pt-0')}>
      <header className="mb-8 flex max-w-2xl flex-col gap-2">
        <h2 id={`${id}-h`} className="text-title">
          {title}
        </h2>
        {intro && <p className="text-lead text-fg-soft">{intro}</p>}
      </header>
      {children}
    </section>
  );
}

export function Spec({ name, children, className, plain }: { name: string; children: ReactNode; className?: string; plain?: boolean }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-3', className)}>
      <h3 className="eyebrow font-sans">{name}</h3>
      <div className={plain ? '' : 'depth-card p-surface flex flex-1 flex-col gap-4 rounded-lg'}>{children}</div>
    </div>
  );
}

export function StateRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label text-fg-muted">{label}</span>
      <div className="flex min-w-0 flex-col items-stretch">{children}</div>
    </div>
  );
}

export const Grid = ({ cols = 2, children }: { cols?: 1 | 2 | 3; children: ReactNode }) => (
  <div className={cn('gap-stack grid', cols === 2 && 'lg:grid-cols-2', cols === 3 && 'md:grid-cols-2 xl:grid-cols-3')}>{children}</div>
);
