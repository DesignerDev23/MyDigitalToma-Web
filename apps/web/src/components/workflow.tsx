'use client';

import { useId, useState, type ReactNode } from 'react';
import type { WorkflowStep } from '../content/solutions';
import { buttonClass } from './button-class';
import { TabList, TabPanel } from './tabs';

export function Workflow({ steps, badge }: { steps: WorkflowStep[]; badge: ReactNode }) {
  const id = useId();
  const [index, setIndex] = useState(0);
  const tabs = steps.map((s, i) => ({ value: String(i), label: s.title }));
  return (
    <div className="grid12 gap-y-6">
      <TabList
        label="Workflow steps"
        tabs={tabs}
        value={String(index)}
        onChange={(v) => setIndex(Number(v))}
        idBase={id}
        vertical
        className="flex flex-col gap-1 lg:col-span-5"
        tabClassName="flex min-h-14 items-center gap-4 rounded-md border border-transparent px-4 py-2 text-left font-display font-semibold text-fg-soft hover:bg-hover aria-selected:border-accent aria-selected:bg-card aria-selected:text-fg aria-selected:shadow-card"
        render={(tab, selected) => {
          const i = Number(tab.value);
          return (
            <>
              <span className={`grid size-8 shrink-0 place-items-center rounded-full text-label tabular ${selected ? 'bg-signal text-on-signal' : i < index ? 'bg-accent text-on-accent' : 'border border-border-strong text-fg-soft'}`}>{i + 1}</span>
              {tab.label}
            </>
          );
        }}
      />
      <div className="lg:col-span-7">
        {steps.map((step, i) => (
          <TabPanel key={step.title} idBase={id} value={String(i)} active={i === index} className="depth-raised rounded-xl">
            <div className="rise-in p-6 sm:p-10">
              <div className="flex items-center justify-between gap-3">
                <p className="ledger">STEP {i + 1} OF {steps.length}</p>
                {badge}
              </div>
              <h3 className="mt-4 text-title tracking-tight">{step.title}</h3>
              <p className="mt-4 text-lead text-fg-soft">{step.body}</p>
              <dl className="mt-8 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg bg-subtle p-4">
                  <dt className="eyebrow">In the workspace</dt>
                  <dd className="mt-2 font-medium text-fg">{step.action}</dd>
                </div>
                <div className="rounded-lg border-l-2 border-signal bg-subtle p-4">
                  <dt className="eyebrow">Result</dt>
                  <dd className="mt-2 font-medium text-fg">{step.outcome}</dd>
                </div>
              </dl>
            </div>
          </TabPanel>
        ))}
        <div className="mt-4 flex justify-between gap-3">
          <button type="button" className={buttonClass('secondary')} onClick={() => setIndex(Math.max(0, index - 1))} aria-disabled={index === 0} disabled={index === 0}>Previous</button>
          {index < steps.length - 1 ? (
            <button type="button" className={buttonClass('primary')} onClick={() => setIndex(index + 1)}>Next step</button>
          ) : (
            <button type="button" className={buttonClass('primary')} onClick={() => setIndex(0)}>Start again</button>
          )}
        </div>
      </div>
    </div>
  );
}
