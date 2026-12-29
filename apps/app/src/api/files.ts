import type { Api } from '@mdt/api';
import { useToast } from '@mdt/ui';
import { useCallback, useEffect, useState } from 'react';
import { saveBlob } from '../components/kit';
import { errorMessage } from '../lib/errors';
import { useApi } from './context';

type File = Awaited<ReturnType<Api['files']['report']>>;

/** Downloads an authenticated file and saves it. `pending` holds the key of the file in flight. */
export function useDownload() {
  const api = useApi();
  const toast = useToast();
  const [pending, setPending] = useState<string | null>(null);
  const download = useCallback(
    async (key: string, load: (files: Api['files']) => Promise<File>) => {
      setPending(key);
      try {
        const file = await load(api.files);
        saveBlob(file.blob, file.filename);
        toast.success('Download started', file.filename);
      } catch (error) {
        toast.error('Could not download the file', errorMessage(error));
      } finally {
        setPending(null);
      }
    },
    [api, toast],
  );
  return { download, pending };
}

/** Loads a PDF into an object URL for previewing. */
export function usePdfPreview(key: string, enabled: boolean, load: (files: Api['files'], signal: AbortSignal) => Promise<File>) {
  const api = useApi();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string; file?: File; url?: string; error?: unknown }>({ key: '' });
  const id = `${key}:${attempt}`;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let url: string | undefined;
    load(api.files, controller.signal)
      .then((file) => {
        if (controller.signal.aborted) return;
        const blob = file.blob.type === 'application/pdf' ? file.blob : new Blob([file.blob], { type: 'application/pdf' });
        url = URL.createObjectURL(blob);
        setState({ key: id, file: { ...file, blob }, url });
      })
      .catch((error: unknown) => !controller.signal.aborted && setState({ key: id, error }));
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
    // `load` is identified by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, enabled, id]);
  const current = state.key === id ? state : undefined;
  return { url: current?.url, file: current?.file, error: current?.error, loading: enabled && !current, retry: () => setAttempt((a) => a + 1) };
}
