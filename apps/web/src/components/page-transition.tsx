'use client';

import { duration, ease, pageTransition } from '@mdt/ui/motion-presets';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

let lastPath: string | null = null;

/** Animates client-side navigations only, so the first page paints straight away. */
export function PageTransition({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const node = ref.current;
    const previous = lastPath;
    lastPath = pathname;
    if (previous === null || previous === pathname || !node?.animate) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.lowPower === 'true') return;
    const from = pageTransition.hidden as { opacity: number; y: number };
    const animation = node.animate(
      [
        { opacity: from.opacity, transform: `translateY(${from.y}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: duration.panel * 1000, easing: `cubic-bezier(${ease.out.join(',')})` },
    );
    return () => animation.cancel();
  }, [pathname]);
  return <div ref={ref}>{children}</div>;
}
