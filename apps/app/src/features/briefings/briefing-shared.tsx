import type { Briefing } from '@mdt/api';
import { formatDate, Icon } from '@mdt/ui';
import { Info } from 'lucide-react';

/** Periods may be date columns stored at UTC midnight. */
function periodDate(value: string, timeZone: string) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}(T00:00:00(\.0+)?Z)?$/.test(value);
  return formatDate(value, dateOnly ? 'UTC' : timeZone);
}

export function briefingPeriod(b: Pick<Briefing, 'period_start' | 'period_end'>, timeZone: string) {
  const start = periodDate(b.period_start, timeZone);
  const end = periodDate(b.period_end, timeZone);
  return start === end ? start : `${start} – ${end}`;
}

export function AiNote() {
  return (
    <p className="flex items-start gap-2 text-label text-fg-muted">
      <Icon icon={Info} size={14} className="mt-0.5" />
      Briefings are written by AI and can be wrong. Check important points against the original mentions.
    </p>
  );
}
