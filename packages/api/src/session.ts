/** Messages exchanged between open tabs. The access token stays in memory in every tab. */
export type SessionMessage =
  | { type: 'token'; accessToken: string; from: string }
  | { type: 'csrf'; csrfToken: string; from: string }
  | { type: 'logout'; expired?: boolean; from: string }
  | { type: 'login'; from: string }
  | { type: 'hello'; from: string };

export interface SessionChannel {
  post: (message: SessionMessage) => void;
  subscribe: (listener: (message: SessionMessage) => void) => () => void;
  close: () => void;
}

/** Runs `fn` while no other tab holds the same lock. */
export type SessionLock = <T>(fn: () => Promise<T>) => Promise<T>;

export interface SessionCoordination {
  lock: SessionLock;
  channel: SessionChannel;
}

const LOCK = 'mdt-session';

export function browserChannel(name = 'mdt-session'): SessionChannel {
  if (typeof BroadcastChannel === 'undefined') {
    return { post: () => undefined, subscribe: () => () => undefined, close: () => undefined };
  }
  const channel = new BroadcastChannel(name);
  (channel as BroadcastChannel & { unref?: () => void }).unref?.();
  const listeners = new Set<(message: SessionMessage) => void>();
  channel.onmessage = (event: MessageEvent<SessionMessage>) => listeners.forEach((l) => l(event.data));
  return {
    post: (message) => channel.postMessage(message),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: () => channel.close(),
  };
}

export function browserLock(name = LOCK): SessionLock {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return <T>(fn: () => Promise<T>) => navigator.locks.request(name, fn) as Promise<T>;
  }
  // Without Web Locks, serialise within this tab only.
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(fn: () => Promise<T>) => {
    const run = tail.then(fn, fn);
    tail = run.catch(() => undefined);
    return run;
  };
}

/** Reads the payload of a JWT for display purposes only. Nothing here is trusted. */
export function readTokenClaims(token: string | null): { sid?: string; sub?: string; exp?: number } {
  const payload = token?.split('.')[1];
  if (!payload) return {};
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(json) as Record<string, unknown>;
    return {
      sid: typeof claims.sid === 'string' ? claims.sid : undefined,
      sub: typeof claims.sub === 'string' ? claims.sub : undefined,
      exp: typeof claims.exp === 'number' ? claims.exp : undefined,
    };
  } catch {
    return {};
  }
}
