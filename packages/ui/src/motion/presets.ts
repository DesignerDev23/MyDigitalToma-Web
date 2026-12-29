import type { Transition, Variants } from 'motion/react';

export const duration = {
  fast: 0.12,
  control: 0.18,
  panel: 0.32,
  story: 0.64,
  storyLong: 0.8,
} as const;

export const ease = {
  standard: [0.2, 0.7, 0.2, 1],
  out: [0.16, 1, 0.3, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

const t = (seconds: number, curve: readonly [number, number, number, number] = ease.out): Transition => ({
  duration: seconds,
  ease: [...curve],
});

export const transitions = {
  control: t(duration.control, ease.standard),
  panel: t(duration.panel),
  story: t(duration.story),
  indicator: { type: 'spring', stiffness: 420, damping: 36 } satisfies Transition,
  shared: { type: 'spring', stiffness: 300, damping: 32 } satisfies Transition,
} as const;

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transitions.panel },
  exit: { opacity: 0, transition: transitions.control },
};

export const riseIn: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: transitions.panel },
  exit: { opacity: 0, y: 6, transition: transitions.control },
};

export const storyReveal: Variants = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: transitions.story },
};

export const wordReveal: Variants = {
  hidden: { opacity: 0, y: '0.6em', rotate: 2 },
  visible: { opacity: 1, y: 0, rotate: 0, transition: transitions.story },
};

export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: transitions.panel },
  exit: { opacity: 0, transition: transitions.control },
};

export function stagger(gap = 0.06, delay = 0): Variants {
  return { hidden: {}, visible: { transition: { staggerChildren: gap, delayChildren: delay } } };
}

export const press = { scale: 0.98, transition: transitions.control };
