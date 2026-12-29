import type { SmartSearchRun } from '@mdt/api';
import { Icon, sourceInfo } from '@mdt/ui';
import { isActiveRun } from '../../lib/labels';
import { drill } from '../../lib/mention-filters';

export const resultsLink = drill.discovery('smart_search');

/** Only recent unfinished runs are worth polling. */
export const isLive = (run: SmartSearchRun) => isActiveRun(run.status) && Date.now() - Date.parse(run.created_at) < 10 * 60_000;

export function SiteList({ sites }: { sites: string[] }) {
  if (!sites.length) return <span className="text-label text-fg-muted">No sites recorded</span>;
  return (
    <ul aria-label="Sites searched" className="flex flex-wrap gap-1.5">
      {sites.map((site) => {
        const info = sourceInfo(site);
        return (
          <li key={site} className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-2.5 py-1 text-label text-fg-soft">
            <Icon icon={info.icon} size={13} />
            {info.label}
          </li>
        );
      })}
    </ul>
  );
}

export function duration(start: string, end: string | null) {
  if (!end) return null;
  const seconds = Math.round((Date.parse(end) - Date.parse(start)) / 1000);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
