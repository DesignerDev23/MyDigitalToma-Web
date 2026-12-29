import type { Body, LoginResult, PlatformResponse } from '@mdt/api/platform';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApi } from '../api/context';

type Status = 'loading' | 'signed-out' | 'signed-in' | 'error';
export type StaffMember = PlatformResponse<'authMe'>;

interface SessionValue {
  status: Status;
  error: unknown;
  staff: StaffMember | undefined;
  retry: () => void;
  login: (input: Body<'login'>) => Promise<LoginResult>;
  logout: () => Promise<void>;
  signedOutReason: 'expired' | 'signed-out' | null;
}

const SessionContext = createContext<SessionValue | null>(null);
export const staffKey = ['admin', 'authMe'] as const;

export function SessionProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<unknown>(null);
  const [signedOutReason, setSignedOutReason] = useState<SessionValue['signedOutReason']>(null);

  const load = useCallback(async () => {
    await queryClient.fetchQuery({ queryKey: staffKey, queryFn: () => api.call('authMe') });
    setSignedOutReason(null);
    setStatus('signed-in');
  }, [api, queryClient]);

  const boot = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      if (await api.client.restore()) await load();
      else setStatus('signed-out');
    } catch (err) {
      if (!api.client.hasSession && (err as { status?: number })?.status === 401) return setStatus('signed-out');
      setError(err);
      setStatus('error');
    }
  }, [api, load]);

  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    void boot();
  }, [boot]);

  useEffect(
    () =>
      api.client.onSession((event) => {
        queryClient.clear();
        if (event !== 'signed-in-elsewhere') {
          setSignedOutReason(event);
          setStatus('signed-out');
          return;
        }
        setStatus('loading');
        void load().catch((err) => {
          setError(err);
          setStatus('error');
        });
      }),
    [api, queryClient, load],
  );

  const me = useQuery({ queryKey: staffKey, queryFn: () => api.call('authMe'), enabled: status === 'signed-in', staleTime: 5 * 60_000 });

  const login = useCallback(
    async (input: Body<'login'>) => {
      const result = await api.login(input);
      if (result.kind === 'setup') return result;
      queryClient.clear();
      try {
        await load();
      } catch (err) {
        setError(err);
        setStatus('error');
        throw err;
      }
      return result;
    },
    [api, queryClient, load],
  );
  const logout = useCallback(() => api.logout(), [api]);

  const value = useMemo<SessionValue>(
    () => ({ status, error, staff: status === 'signed-in' ? me.data : undefined, retry: () => void boot(), login, logout, signedOutReason }),
    [status, error, me.data, boot, login, logout, signedOutReason],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

export function useStaff(): StaffMember {
  const { staff } = useSession();
  if (!staff) throw new Error('useStaff needs a signed-in staff member');
  return staff;
}
