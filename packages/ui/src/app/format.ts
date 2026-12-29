import { formatNumber } from '../lib/format';

export const humanise = (value: string) => {
  const text = value.replace(/[_.-]+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;

export function formatDateTime(value: string | null | undefined, timeZone = 'Africa/Lagos') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  }
}

/** Normalises a day value, which may arrive as an ISO timestamp at UTC midnight. */
export const dayKey = (day: string) => day.slice(0, 10);

export function dayLabel(day: string) {
  return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${dayKey(day)}T00:00:00Z`));
}

/** Fills every day in the window so gaps read as zero. */
export function fillDays(points: Array<{ day: string; count: number }>, days = 30, now = new Date()) {
  const counts = new Map<string, number>();
  for (const p of points) counts.set(dayKey(p.day), (counts.get(dayKey(p.day)) ?? 0) + p.count);
  const latest = [...counts.keys()].sort().at(-1);
  const today = now.toISOString().slice(0, 10);
  const end = Date.parse(`${latest && latest > today ? latest : today}T00:00:00Z`);
  const earliest = [...counts.keys()].sort()[0];
  const span = earliest ? Math.max(days, Math.round((end - Date.parse(`${earliest}T00:00:00Z`)) / 86_400_000) + 1) : days;
  return Array.from({ length: Math.min(span, 400) }, (_, i) => {
    const key = new Date(end - (Math.min(span, 400) - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { key, label: dayLabel(key), value: counts.get(key) ?? 0 };
  });
}

/** Accepts a bare domain and returns an http(s) URL, or null. */
export function normaliseUrl(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}
