function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const clean = hex.replace('#', '');
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => channel(parseInt(clean.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Text and surface pairs used across the system: [foreground, background, minimum]. */
const text = ['fg', 'fg-body', 'fg-soft', 'fg-muted', 'accent-text'];
const surfaces = ['canvas', 'card', 'raised', 'modal', 'subtle', 'tint', 'hover'];

export const contrastPairs: ReadonlyArray<readonly [string, string, number]> = [
  ...text.flatMap((fg) => surfaces.map((bg) => [fg, bg, 4.5] as const)),
  ['fg', 'tint-strong', 4.5],
  ['fg', 'pressed', 4.5],
  ['accent-text', 'tint-strong', 4.5],
  ['on-accent', 'accent', 4.5],
  ['on-accent', 'accent-hover', 4.5],
  ['on-accent', 'accent-pressed', 4.5],
  ['on-signal', 'signal', 4.5],
  ['on-danger', 'danger', 4.5],
  ['on-danger', 'danger-hover', 4.5],
  ...(['positive', 'negative', 'fair', 'pending', 'info', 'warning'] as const).flatMap(
    (tone) =>
      [
        [tone, `${tone}-surface`, 4.5],
        [tone, 'card', 4.5],
        [tone, 'canvas', 4.5],
        ['fg', `${tone}-surface`, 4.5],
        ['fg-body', `${tone}-surface`, 4.5],
      ] as const,
  ),
  ['focus', 'card', 3],
  ['focus', 'canvas', 3],
  ['border-strong', 'card', 3],
];
