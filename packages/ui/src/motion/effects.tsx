'use client';

import {
  MotionConfig,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type CSSProperties,
} from 'react';
import { cn } from '../lib/cn';
import { formatNumber } from '../lib/format';
import { duration, ease, storyReveal } from './presets';

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function useLowPower(): boolean {
  const [low, setLow] = useState(false);
  useEffect(() => {
    setLow(document.documentElement.dataset.lowPower === 'true');
  }, []);
  return low;
}

function useEffectsEnabled(): boolean {
  const reduced = useReducedMotion();
  const low = useLowPower();
  return !reduced && !low;
}

/**
 * Content is server-rendered visible. Elements below the fold are hidden after
 * hydration and revealed on scroll, so nothing depends on the animation to be read.
 */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
  const enabled = useEffectsEnabled();
  const [state, setState] = useState<'static' | 'hidden' | 'visible'>('static');

  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node) {
      setState('static');
      return;
    }
    if (inView) {
      setState((s) => (s === 'hidden' ? 'visible' : s));
    } else if (node.getBoundingClientRect().top > window.innerHeight) {
      setState('hidden');
    }
  }, [enabled, inView]);

  const variants = {
    ...storyReveal,
    hidden: { opacity: 0, y: 28, transition: { duration: 0 } },
    visible: { opacity: 1, y: 0, transition: { duration: duration.story, delay, ease: [...ease.out] as [number, number, number, number] } },
  };
  return (
    <motion.div
      ref={ref}
      className={className}
      variants={variants}
      initial={false}
      animate={state === 'static' ? undefined : state}
    >
      {children}
    </motion.div>
  );
}

/** Headline words rise in on first paint using CSS, so text stays in the document order. */
export function KineticHeadline({ text, className, as: Tag = 'h1' }: { text: string; className?: string; as?: 'h1' | 'h2' }) {
  const words = text.split(' ');
  return (
    <Tag className={cn('kinetic', className)} aria-label={text}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} aria-hidden="true" className="inline-block overflow-hidden pb-1 align-bottom">
          <span className="kinetic-word inline-block" style={{ '--i': i } as CSSProperties}>
            {word}
            {i < words.length - 1 ? '\u00a0' : ''}
          </span>
        </span>
      ))}
    </Tag>
  );
}

export function Magnetic({ children, strength = 0.25, className }: { children: ReactNode; strength?: number; className?: string }) {
  const enabled = useEffectsEnabled();
  const x = useSpring(0, { stiffness: 220, damping: 18 });
  const y = useSpring(0, { stiffness: 220, damping: 18 });
  const onMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (!enabled || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set(Math.max(-10, Math.min(10, (event.clientX - box.left - box.width / 2) * strength)));
    y.set(Math.max(-8, Math.min(8, (event.clientY - box.top - box.height / 2) * strength)));
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <motion.span className={cn('inline-flex', className)} style={{ x, y }} onPointerMove={onMove} onPointerLeave={reset}>
      {children}
    </motion.span>
  );
}

export function TiltCard({ children, className, max = 5 }: { children: ReactNode; className?: string; max?: number }) {
  const enabled = useEffectsEnabled();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), { stiffness: 180, damping: 20 });
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), { stiffness: 180, damping: 20 });
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    const rx = (event.clientX - box.left) / box.width;
    const ry = (event.clientY - box.top) / box.height;
    px.set(rx);
    py.set(ry);
    event.currentTarget.style.setProperty('--mx', `${rx * 100}%`);
    event.currentTarget.style.setProperty('--my', `${ry * 100}%`);
  };
  return (
    <motion.div
      className={cn('tilt-card relative', className)}
      style={enabled ? { rotateX, rotateY, transformPerspective: 900 } : undefined}
      onPointerMove={onMove}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Glass surface with a specular highlight that follows the pointer. */
export function LiquidGlass({ children, className }: { children: ReactNode; className?: string }) {
  const enabled = useEffectsEnabled();
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled) return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
  };
  return (
    <div className={cn('depth-glass depth-glass-liquid', className)} onPointerMove={onMove}>
      {children}
    </div>
  );
}

/** Mount once on the website. Enables SVG refraction only on capable Chromium browsers. */
export function RefractionFilter() {
  const enabled = useEffectsEnabled();
  useEffect(() => {
    const chromium = /Chrome\//.test(navigator.userAgent) && !/Mobile|Android/.test(navigator.userAgent);
    const plain =
      window.matchMedia('(prefers-reduced-transparency: reduce)').matches ||
      window.matchMedia('(prefers-contrast: more)').matches;
    if (!enabled || !chromium || plain) return;
    document.documentElement.dataset.refraction = 'on';
    return () => {
      delete document.documentElement.dataset.refraction;
    };
  }, [enabled]);
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <filter id="mdt-refraction" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="40" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/** Counts up once on first view. The final value is always available to assistive tech. */
export function CountUp({ value, format = formatNumber }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const played = useRef(false);

  useEffect(() => {
    if (!inView || reduced || played.current || value === 0) {
      setShown(value);
      return;
    }
    played.current = true;
    const controls = animate(0, value, {
      duration: duration.storyLong,
      ease: [...ease.out],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => {
      controls.stop();
      setShown(value);
    };
  }, [inView, reduced, value]);

  return (
    <span ref={ref} className="tabular">
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
