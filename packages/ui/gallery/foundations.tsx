import { useEffect, useState } from 'react';
import { BrandPattern, Button, IconTile, KineticHeadline, LiquidGlass, Logo, Magnetic, SentimentChip, TiltCard, icons, useTheme, useToast, type IconName, type Pattern } from '../src';
import { contrastPairs, contrastRatio } from '../src/lib/contrast';
import { RefractionFilter } from '../src/motion';
import { Grid, Section, Spec } from './kit';

const semantic = ['canvas', 'card', 'subtle', 'tint', 'border', 'fg', 'fg-body', 'fg-soft', 'fg-muted', 'accent', 'signal', 'positive', 'negative', 'fair', 'pending'];
const ramps = ['ink', 'blue', 'amber'];
const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

function useTokens() {
  const { resolvedTheme } = useTheme();
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const style = getComputedStyle(document.documentElement);
      const names = new Set([...semantic, ...contrastPairs.flatMap(([a, b]) => [a, b])]);
      setValues(Object.fromEntries([...names].map((n) => [n, style.getPropertyValue(`--${n}`).trim()])));
    }, 50);
    return () => window.clearTimeout(timer);
  }, [resolvedTheme]);
  return values;
}

function ContrastReport({ tokens }: { tokens: Record<string, string> }) {
  const results = contrastPairs
    .filter(([a, b]) => tokens[a]?.startsWith('#') && tokens[b]?.startsWith('#'))
    .map(([fg, bg, min]) => ({ fg, bg, min, ratio: contrastRatio(tokens[fg]!, tokens[bg]!) }));
  const failing = results.filter((r) => r.ratio < r.min);
  const lowest = [...results].sort((a, b) => a.ratio / a.min - b.ratio / b.min).slice(0, 6);
  return (
    <div className="flex flex-col gap-3">
      <p className="font-display text-section font-semibold text-fg tabular">
        {results.length - failing.length}/{results.length} pairs pass WCAG AA
      </p>
      <ul className="divide-y">
        {lowest.map((r) => (
          <li key={`${r.fg}-${r.bg}`} className="flex items-center gap-3 py-2 text-label">
            <span className="grid size-9 place-items-center rounded-sm border" style={{ background: `var(--${r.bg})` }} aria-hidden="true">
              <span className="h-1.5 w-5 rounded-full" style={{ background: `var(--${r.fg})` }} />
            </span>
            <span className="flex-1 text-fg-soft">
              {r.fg} on {r.bg}
            </span>
            <span className="font-semibold text-fg tabular">{r.ratio.toFixed(2)}:1</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Foundations() {
  const tokens = useTokens();
  const toast = useToast();
  return (
    <>
      <Section id="brand" title="Identity" intro="Ink and Signal. Two open pages form the M; the amber dot is a new mention arriving.">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="depth-card grid h-44 place-items-center rounded-lg">
            <Logo className="h-10" />
          </div>
          <div data-theme="dark" data-surface="ink" className="grid h-44 place-items-center rounded-lg bg-brand-ink">
            <Logo className="h-10" />
          </div>
          <div className="depth-card grid h-44 place-items-center rounded-lg">
            <Logo variant="stacked" />
          </div>
        </div>
      </Section>

      <Section id="colour" title="Colour" intro="Components only use semantic tokens. Every text and surface pair is checked against WCAG AA in both themes.">
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div className="flex flex-col gap-6">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {semantic.map((name) => (
                <li key={name} className="depth-card overflow-hidden rounded-md">
                  <div className="h-14 border-b" style={{ background: `var(--${name})` }} />
                  <div className="p-2.5">
                    <p className="text-label font-semibold text-fg">{name}</p>
                    <p className="font-mono text-label text-fg-muted uppercase">{tokens[name]}</p>
                  </div>
                </li>
              ))}
            </ul>
            {ramps.map((ramp) => (
              <div key={ramp}>
                <p className="eyebrow mb-2">{ramp}</p>
                <div className="grid grid-cols-11 overflow-hidden rounded-md border" role="img" aria-label={`${ramp} ramp`}>
                  {steps.map((s) => (
                    <div key={s} title={`${ramp}-${s}`} className="h-10" style={{ background: `var(--${ramp}-${s})` }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Spec name="Contrast">
            <ContrastReport tokens={tokens} />
          </Spec>
        </div>
        <div className="mt-8">
          <Spec name="Sentiment">
            <div className="flex flex-wrap gap-2">
              {['positive', 'negative', 'neutral', 'mixed', null].map((s) => (
                <SentimentChip key={s ?? 'p'} sentiment={s} />
              ))}
              <SentimentChip sentiment="neutral" grouped />
            </div>
            <p className="text-label text-fg-muted">Filters and corrections keep four values. Summaries may group neutral and mixed as Fair.</p>
          </Spec>
        </div>
      </Section>

      <Section id="type" title="Type" intro="Sora for headings and numbers, Outfit for reading, Noto Sans for Nigerian letters and the naira sign.">
        <div className="depth-card divide-y rounded-lg">
          {[
            ['Hero', 'text-hero font-display font-bold tracking-tight', 'Every mention'],
            ['Display', 'text-display font-display font-bold tracking-tight', 'Know what is said'],
            ['Title', 'text-title font-display font-semibold tracking-tight', 'Mentions'],
            ['Section', 'text-section font-display font-semibold', 'Recent activity'],
            ['Card', 'text-card-title font-display font-semibold', 'Top sources'],
            ['Lead', 'text-lead', 'Know what is being said, and what to do next.'],
            ['Body', 'text-body', 'Review each mention and open the original link.'],
            ['Label', 'text-label', 'Last search 10 minutes ago'],
          ].map(([name, cls, text]) => (
            <div key={name} className="px-surface grid gap-2 py-4 md:grid-cols-[8rem_1fr] md:items-baseline">
              <span className="text-label text-fg-muted">{name}</span>
              <p className={`${cls} min-w-0 text-fg`}>{text}</p>
            </div>
          ))}
          <div className="px-surface grid gap-2 bg-subtle py-5 md:grid-cols-[8rem_1fr] md:items-baseline">
            <span className="text-label text-fg-muted">Fallback</span>
            <p className="font-display text-section font-semibold text-fg tabular">Ɓ ɓ Ɗ ɗ Ƙ ƙ Ẹ ẹ Ọ ọ Ṣ ṣ · ₦1,284</p>
          </div>
        </div>
      </Section>

      <Section id="depth" title="Shape and depth" intro="Five levels, from the paper canvas to a modal. Glass is reserved for navigation and floating layers.">
        <div className="relative overflow-hidden rounded-xl border bg-canvas p-6">
          <div aria-hidden="true" className="absolute -top-10 right-10 size-48 rounded-full bg-accent/40" />
          <div aria-hidden="true" className="absolute right-40 -bottom-12 size-40 rounded-full bg-signal/50" />
          <div className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['Canvas', 'depth-canvas border border-dashed'],
              ['Card', 'depth-card'],
              ['Raised', 'depth-raised'],
              ['Floating glass', 'depth-glass'],
              ['Modal', 'depth-modal'],
            ].map(([name, cls]) => (
              <div key={name} className={`${cls} flex h-32 items-end rounded-lg p-4 font-medium text-fg`}>
                {name}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-4">
          {['rounded-sm', 'rounded-md', 'rounded-lg', 'rounded-xl', 'rounded-full'].map((r, i) => (
            <div key={r} className={`${r} grid size-20 place-items-center border border-border-strong bg-tint text-label text-fg tabular`}>
              {['8', '12', '16', '24', 'Full'][i]}
            </div>
          ))}
        </div>
      </Section>

      <Section id="icons" title="Icons" intro="1.75 px rounded outline in soft tiles. Blue marks the active item.">
        <div className="depth-card p-surface grid grid-cols-3 gap-5 rounded-lg sm:grid-cols-4 lg:grid-cols-8">
          {(Object.keys(icons) as IconName[]).map((name, i) => (
            <div key={name} className="flex flex-col items-center gap-2">
              <IconTile icon={icons[name]} active={i === 0} />
              <span className="text-label text-fg-muted">{name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="patterns" title="Signature patterns" intro="Slow ambient motion on the branded gradient. Patterns fade out before they reach text.">
        <RefractionFilter />
        <Grid cols={3}>
          {(['rings', 'ripples', 'dots', 'records', 'pages'] as Pattern[]).map((p) => (
            <figure key={p} data-theme="dark" data-surface="ink" className="brand-gradient relative m-0 h-52 overflow-hidden rounded-lg">
              <BrandPattern pattern={p} fade="bottom" />
              <figcaption className="absolute bottom-4 left-5 text-label font-medium text-fg capitalize">{p}</figcaption>
            </figure>
          ))}
          <div data-theme="dark" data-surface="ink" className="brand-gradient relative grid h-52 place-items-center overflow-hidden rounded-lg p-6">
            <BrandPattern pattern="dots" fade="none" />
            <LiquidGlass className="rounded-lg p-5">
              <p className="font-display font-semibold text-fg">Liquid glass</p>
              <p className="text-label text-fg-soft">Move the pointer across.</p>
            </LiquidGlass>
          </div>
        </Grid>
      </Section>

      <Section id="motion" title="Motion" intro="120–200 ms for controls, 250–400 ms for panels, 500–800 ms for website storytelling. Reduced motion turns these off.">
        <Grid cols={3}>
          <Spec name="Kinetic headline">
            <MotionDemo />
          </Spec>
          <Spec name="Magnetic button">
            <div className="grid flex-1 place-items-center py-6">
              <Magnetic>
                <Button size="lg" onClick={() => toast.info('Magnetic button pressed')}>
                  Get started
                </Button>
              </Magnetic>
            </div>
          </Spec>
          <Spec name="Tilt and spotlight" plain>
            <TiltCard className="depth-card p-surface h-40 rounded-lg">
              <p className="font-display font-semibold text-fg">Hover to tilt</p>
              <p className="mt-2 text-label text-fg-muted">Used on website feature tiles.</p>
            </TiltCard>
          </Spec>
        </Grid>
      </Section>
    </>
  );
}

function MotionDemo() {
  const [run, setRun] = useState(0);
  return (
    <>
      <KineticHeadline key={run} as="h2" text="On record." className="text-display font-bold" />
      <Button variant="secondary" size="sm" className="self-start" onClick={() => setRun((r) => r + 1)}>
        Replay
      </Button>
    </>
  );
}
