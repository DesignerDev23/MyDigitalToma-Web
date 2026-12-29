import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastPairs, contrastRatio } from './contrast';

const css = readFileSync(resolve(__dirname, '../styles/tokens.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1]!, m[2]!]));
}

describe.each([
  ['light', "[data-theme='light'] {"],
  ['dark', "[data-theme='dark'] {"],
])('%s theme contrast', (_, selector) => {
  const tokens = block(selector);
  it.each(contrastPairs.map((p) => [...p] as [string, string, number]))('%s on %s meets %s:1', (fg, bg, min) => {
    expect(tokens[fg], fg).toBeDefined();
    expect(tokens[bg], bg).toBeDefined();
    expect(contrastRatio(tokens[fg]!, tokens[bg]!)).toBeGreaterThanOrEqual(min);
  });
});

it('keeps ink panel text readable across the whole gradient', () => {
  const ink = block("[data-surface='ink'] {");
  for (const stop of ['#0e1b33', '#14254a', '#1f3aa8']) {
    for (const token of ['fg', 'fg-body', 'fg-soft', 'fg-muted', 'accent-text']) {
      expect(contrastRatio(ink[token]!, stop), `${token} on ${stop}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
