import type { PlatformApi } from '@mdt/api/platform';
import { createContext, useContext, type ReactNode } from 'react';

const ApiContext = createContext<PlatformApi | null>(null);

export function ApiProvider({ api, children }: { api: PlatformApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useApi(): PlatformApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useApi must be used inside ApiProvider');
  return api;
}
