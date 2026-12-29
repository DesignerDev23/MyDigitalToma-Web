import { useId, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { wordmark } from '../wordmark';

function Mark() {
  return (
    <>
      <path d="M8 52V14L30.5 30V42L18 33V52Z" fill="var(--logo-ink)" />
      <path d="M56 52V14L33.5 30V42L46 33V52Z" fill="var(--logo-blue)" />
      <circle cx="32" cy="14" r="5.5" fill="var(--signal)" />
    </>
  );
}

function Wordmark({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      {wordmark.map((g) => (
        <path key={g.transform} transform={g.transform} d={g.d} fill={g.accent ? 'var(--logo-blue)' : 'var(--logo-ink)'} />
      ))}
    </g>
  );
}

export function Logo({ variant = 'full', className, title = 'MyDigitalToma' }: { variant?: 'full' | 'symbol' | 'stacked'; className?: string; title?: string }) {
  if (variant === 'symbol') {
    return (
      <svg viewBox="4 4 56 56" role="img" aria-label={title} className={cn('size-8 shrink-0', className)}>
        <Mark />
      </svg>
    );
  }
  if (variant === 'stacked') {
    return (
      <svg viewBox="-54.61 4 173.21 81.7" role="img" aria-label={title} className={cn('h-20 w-auto shrink-0', className)}>
        <Mark />
        <Wordmark transform="translate(-52.41 76.91) scale(0.022)" />
      </svg>
    );
  }
  return (
    <svg viewBox="4 4 338.35 56" role="img" aria-label={title} className={cn('h-7 w-auto shrink-0', className)}>
      <Mark />
      <Wordmark transform="translate(65.05 46) scale(0.036)" />
    </svg>
  );
}

export type Pattern = 'rings' | 'ripples' | 'dots' | 'records' | 'pages';

/**
 * Decorative brand backdrop. Keep it away from small text with `fade`.
 */
export function BrandPattern({ pattern, animated = true, className, fade = 'left' }: { pattern: Pattern; animated?: boolean; className?: string; fade?: 'left' | 'right' | 'bottom' | 'corner' | 'none' }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const anim = (name: string) => (animated ? name : undefined);
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 overflow-hidden', fade !== 'none' && `pattern-fade-${fade}`, className)}>
      {pattern === 'rings' && (
        <svg viewBox="0 0 800 800" className={cn('absolute -top-1/3 -right-1/4 size-240 max-w-none', anim('ambient-orbit'))}>
          {[120, 180, 240, 300, 360, 400].map((r, i) => (
            <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="var(--pattern-stroke)" strokeDasharray={i % 2 ? '2 10' : undefined} />
          ))}
          <circle cx="700" cy="400" r="6" fill="var(--signal)" />
        </svg>
      )}
      {pattern === 'ripples' && (
        <svg viewBox="0 0 600 600" className="absolute top-1/2 right-0 size-144 -translate-y-1/2">
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx="300" cy="300" r={120 + i * 30} fill="none" stroke="var(--pattern-stroke)" strokeWidth="1.5" className={anim('ambient-ripple')} style={{ animationDelay: `${i * 1.4}s` }} />
          ))}
          <circle cx="300" cy="300" r="8" fill="var(--signal)" />
        </svg>
      )}
      {(pattern === 'dots' || pattern === 'records' || pattern === 'pages') && (
        <svg className="size-full">
          <defs>
            <pattern id={id} width={pattern === 'pages' ? 96 : pattern === 'dots' ? 24 : 60} height={pattern === 'pages' ? 64 : pattern === 'dots' ? 24 : 20} patternUnits="userSpaceOnUse">
              {pattern === 'dots' && (
                <>
                  <circle cx="6" cy="8" r="2" fill="var(--pattern-stroke)" />
                  <path d="M16 8h5M16 15h3" stroke="var(--pattern-stroke)" strokeWidth="1.5" strokeLinecap="round" />
                </>
              )}
              {pattern === 'records' && <path d="M0 5h18M0 12h10M0 17h4" stroke="var(--pattern-stroke)" strokeWidth="2" strokeLinecap="round" />}
              {pattern === 'pages' && <path d="M16 16l16 6 16-6v24l-16 6-16-6Z M32 22v24" fill="none" stroke="var(--pattern-stroke)" strokeWidth="1.75" strokeLinejoin="round" />}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
          {pattern === 'dots' &&
            [
              [78, 22],
              [62, 58],
              [88, 74],
              [70, 40],
            ].map(([x, y], i) => <circle key={i} cx={`${x}%`} cy={`${y}%`} r="4" fill="var(--signal)" className={anim('ambient-twinkle')} style={{ animationDelay: `${i}s` }} />)}
        </svg>
      )}
    </div>
  );
}

export function InkPanel({ children, pattern = 'rings', fade = 'left', className, contentClassName, as: Tag = 'div' }: { children: ReactNode; pattern?: Pattern | null; fade?: 'left' | 'right' | 'bottom' | 'corner'; className?: string; contentClassName?: string; as?: 'div' | 'section' | 'aside' | 'header' }) {
  return (
    <Tag data-theme="dark" data-surface="ink" className={cn('brand-gradient relative isolate overflow-hidden', className)}>
      <div aria-hidden="true" className={cn('pattern-grid absolute inset-0', `pattern-fade-${fade}`)} />
      {pattern && <BrandPattern pattern={pattern} fade={fade} />}
      <div className={cn('relative', contentClassName)}>{children}</div>
    </Tag>
  );
}
