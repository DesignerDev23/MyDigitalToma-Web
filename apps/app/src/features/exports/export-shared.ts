import type { ExportJob } from '@mdt/api';
import { FileSpreadsheet, FileText, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useInvalidate } from '../../api/actions';
import { isActiveRun, plural } from '../../lib/labels';

export type ExportFormat = ExportJob['format'];
export const POLL_MS = 3000;

export const formats: Record<ExportFormat, { label: string; name: string; description: string; icon: LucideIcon }> = {
  csv: { label: 'CSV', name: 'CSV export', description: 'Plain text that opens in almost any tool.', icon: FileText },
  xlsx: { label: 'Excel (XLSX)', name: 'Excel export', description: 'A workbook ready to open in Excel or Google Sheets.', icon: FileSpreadsheet },
};

export const formatInfo = (format: string) => formats[format as ExportFormat] ?? { label: format.toUpperCase(), name: `${format.toUpperCase()} export`, description: '', icon: FileText };

export const exportColumns = ['ID', 'Source', 'Title', 'Excerpt', 'URL', 'Author', 'Published date', 'Sentiment', 'Topic', 'Language', 'How it was found'];

export function rowsLabel(job: ExportJob) {
  if (job.status === 'completed' && job.row_count !== null) return plural(job.row_count, 'row');
  if (isActiveRun(job.status)) return 'Counting rows';
  return job.row_count !== null ? plural(job.row_count, 'row') : 'No rows';
}

/** Refreshes usage and the export list once a preparing export settles. */
export function useSettledRefresh(jobs: ExportJob[] | undefined) {
  const refresh = useInvalidate();
  const active = jobs?.filter((j) => isActiveRun(j.status)).length ?? 0;
  const before = useRef(active);
  useEffect(() => {
    if (active < before.current) void refresh('usage', 'exports');
    before.current = active;
  }, [active, refresh]);
}
