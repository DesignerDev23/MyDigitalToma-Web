'use client';

import { useLowPower } from '@mdt/ui/motion';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

export function ParallaxRings() {
  const reduced = useReducedMotion();
  const low = useLowPower();
  const { scrollY } = useScroll();
  const slow = useTransform(scrollY, [0, 900], [0, 140]);
  const fast = useTransform(scrollY, [0, 900], [0, -120]);
  const still = reduced || low;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden lg:block">
      <motion.svg viewBox="0 0 800 800" className="absolute top-1/2 -right-40 size-240 -translate-y-1/2 max-w-none" style={still ? undefined : { y: slow }}>
        {[180, 260, 340].map((r, i) => (
          <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="var(--pattern-stroke)" strokeDasharray={i === 1 ? '3 12' : undefined} />
        ))}
      </motion.svg>
      <motion.svg viewBox="0 0 800 800" className="absolute top-1/2 -right-40 size-240 -translate-y-1/2 max-w-none" style={still ? undefined : { y: fast }}>
        <g className="ambient-orbit origin-center">
          <circle cx="400" cy="400" r="300" fill="none" stroke="var(--pattern-stroke)" strokeWidth="1.5" strokeDasharray="60 40" />
          <circle cx="400" cy="100" r="5" fill="var(--signal)" />
          <circle cx="700" cy="400" r="3.5" fill="var(--signal)" />
        </g>
      </motion.svg>
    </div>
  );
}
