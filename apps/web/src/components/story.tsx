'use client';

import { AnimatePresence, motion } from 'motion/react';
import { riseIn } from '@mdt/ui/motion-presets';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface StoryStep {
  id: string;
  title: string;
  body: string;
  points: string[];
  visual: ReactNode;
}

export function Story({ steps }: { steps: StoryStep[] }) {
  const [pinned, setPinned] = useState(false);
  const [active, setActive] = useState(0);
  const refs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)');
    const update = () => setPinned(media.matches && document.documentElement.dataset.lowPower !== 'true');
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!pinned) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    refs.current.forEach((node) => node && observer.observe(node));
    return () => observer.disconnect();
  }, [pinned]);

  const current = steps[active] ?? steps[0]!;

  return (
    <div className="story grid12 gap-y-14" data-pinned={pinned || undefined}>
      <ol className="space-y-16 lg:col-span-5">
        {steps.map((step, i) => (
          <li
            key={step.id}
            ref={(node) => {
              refs.current[i] = node;
            }}
            data-index={i}
            aria-current={pinned && active === i ? 'step' : undefined}
            className="story-step flex flex-col justify-center last:mb-0"
          >
            <div className={`border-l-2 pl-6 ${pinned && active !== i ? 'border-border' : 'border-signal'}`}>
              <p className="ledger">0{i + 1} / 0{steps.length}</p>
              <h3 className="mt-2 text-title tracking-tight">{step.title}</h3>
              <p className="mt-4 text-lead text-fg-soft">{step.body}</p>
              <ul className="mt-5 space-y-2">
                {step.points.map((p) => (
                  <li key={p} className="flex gap-3 text-fg-body">
                    <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="story-inline mt-8">{step.visual}</div>
          </li>
        ))}
      </ol>
      <div className="lg:col-span-7 lg:pl-6">
        <div className="story-stage" role="region" aria-label={`${current.title} preview`}>
          <div aria-hidden="true" className="mb-4 flex gap-2">
            {steps.map((s, i) => (
              <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-track">
                <span className="bar-fill block h-full bg-signal" style={{ transform: `scaleX(${i <= active ? 1 : 0})` }} />
              </span>
            ))}
          </div>
          {pinned && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={current.id} variants={riseIn} initial="hidden" animate="visible" exit="exit">
                {current.visual}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
