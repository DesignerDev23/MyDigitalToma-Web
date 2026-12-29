import type { LoginInput, User, WorkspaceSummary } from '@mdt/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApi } from '../api/context';
import { keys, readStored, store } from '../lib/storage';

type Status = 'loading' | 'signed-out' | 'signed-in' | 'error';
export type WorkspaceLoss = 'suspended' | 'missing';

interface SessionValue {
  status: Status;
  error: unknown;
  user: User | undefined;
  workspaces: WorkspaceSummary[];
  workspace: WorkspaceSummary | undefined;
  retry: () => void;
  login: (input: LoginInput) => Promise<User>;
  logout: () => Promise<void>;
  selectWorkspace: (id: string | null, lost?: WorkspaceLoss) => void;
  workspaceLoss: WorkspaceLoss | null;
  refreshWorkspaces: () => Promise<WorkspaceSummary[]>;
  signedOutReason: 'expired' | 'signed-out' | null;
}

const SessionContext = createContext<SessionValue | null>(null);

export const userKey = ['account', 'me'] as const;
export const workspacesKey = ['account', 'organizations'] as const;

export function pickWorkspace(list: WorkspaceSummary[], preferred: string | null): WorkspaceSummary | undefined {
  const active = list.filter((w) => w.status === 'active');
  return active.find((w) => w.id === preferred) ?? active[0];
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<unknown>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaceLoss, setWorkspaceLoss] = useState<WorkspaceLoss | null>(null);
  const [signedOutReason, setSignedOutReason] = useState<SessionValue['signedOutReason']>(null);

  const activate = useCallback(
    (id: string | null) => {
      api.client.setOrganization(id);
      setWorkspaceId(id);
      if (id) store(keys.workspace, id);
    },
    [api],
  );

  const loadAccount = useCallback(async () => {
    const [user, list] = await Promise.all([
      queryClient.fetchQuery({ queryKey: userKey, queryFn: () => api.call('me') }),
      queryClient.fetchQuery({ queryKey: workspacesKey, queryFn: () => api.call('organizations') }),
    ]);
    activate(pickWorkspace(list, readStored(keys.workspace))?.id ?? null);
    setSignedOutReason(null);
    setStatus('signed-in');
    return user;
  }, [api, queryClient, activate]);

  const boot = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      if (await api.client.restore()) await loadAccount();
      else setStatus('signed-out');
    } catch (err) {
      if (!api.client.hasSession && (err as { status?: number })?.status === 401) {
        setStatus('signed-out');
        return;
      }
      setError(err);
      setStatus('error');
    }
  }, [api, loadAccount]);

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
        setWorkspaceId(null);
        setWorkspaceLoss(null);
        api.client.setOrganization(null);
        if (event !== 'signed-in-elsewhere') {
          setSignedOutReason(event);
          setStatus('signed-out');
          return;
        }
        setStatus('loading');
        void loadAccount().catch((err) => {
          setError(err);
          setStatus('error');
        });
      }),
    [api, queryClient, loadAccount],
  );

  const userQuery = useQuery({ queryKey: userKey, queryFn: () => api.call('me'), enabled: status === 'signed-in', staleTime: 5 * 60_000 });
  const listQuery = useQuery({
    queryKey: workspacesKey,
    queryFn: () => api.call('organizations'),
    enabled: status === 'signed-in',
    staleTime: 5 * 60_000,
  });
  const workspaces = useMemo(() => listQuery.data ?? [], [listQuery.data]);

  const login = useCallback(
    async (input: LoginInput) => {
      await api.login(input);
      queryClient.clear();
      try {
        return await loadAccount();
      } catch (err) {
        setError(err);
        setStatus('error');
        throw err;
      }
    },
    [api, queryClient, loadAccount],
  );

  const logout = useCallback(() => api.logout(), [api]);

  const selectWorkspace = useCallback(
    (id: string | null, lost?: WorkspaceLoss) => {
      setWorkspaceLoss(lost ?? null);
      if (id === api.client.currentOrganization) return;
      void queryClient.cancelQueries({ queryKey: ['ws'] });
      queryClient.removeQueries({ queryKey: ['ws'] });
      activate(id);
    },
    [api, queryClient, activate],
  );

  const refreshWorkspaces = useCallback(() => queryClient.fetchQuery({ queryKey: workspacesKey, queryFn: () => api.call('organizations'), staleTime: 0 }), [api, queryClient]);

  const workspace = workspaces.find((w) => w.id === workspaceId);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      error,
      user: status === 'signed-in' ? userQuery.data : undefined,
      workspaces,
      workspace,
      retry: () => void boot(),
      login,
      logout,
      selectWorkspace,
      refreshWorkspaces,
      signedOutReason,
      workspaceLoss,
    }),
    [status, error, userQuery.data, workspaces, workspace, boot, login, logout, selectWorkspace, refreshWorkspaces, signedOutReason, workspaceLoss],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

export function useWorkspace(): WorkspaceSummary {
  const { workspace } = useSession();
  if (!workspace) throw new Error('useWorkspace needs an active workspace');
  return workspace;
}
