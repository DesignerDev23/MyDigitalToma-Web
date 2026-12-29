export type ButtonTone = 'primary' | 'secondary' | 'ghost';

export function buttonClass(tone: ButtonTone = 'primary', large = false, extra = '') {
  return `btn btn-${tone}${large ? ' btn-lg' : ''}${extra ? ` ${extra}` : ''}`;
}
