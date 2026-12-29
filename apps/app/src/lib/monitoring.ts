import { isApiError } from '@mdt/api';

/** Non-identifying facts about a failure. No messages, URLs, tokens or user data. */
export interface ErrorReport {
  kind: string;
  status?: number;
  route?: string;
}

type Reporter = (report: ErrorReport) => void;
let reporter: Reporter | null = null;

/** Attach an error monitoring provider here once one has been chosen. */
export function setErrorReporter(next: Reporter | null) {
  reporter = next;
}

export function reportError(error: unknown) {
  if (!reporter) return;
  if (isApiError(error)) {
    reporter({ kind: error.code, status: error.status, route: error.path?.replace(/[0-9a-f-]{36}/gi, ':id') });
    return;
  }
  reporter({ kind: error instanceof Error ? error.name : 'Unknown' });
}
