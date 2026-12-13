import { hasPermission as evaluate, ProblemError } from '@konnectere/contracts';
import type { Permission, PermissionMode } from '@konnectere/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { createAuthClient, type AuthClient } from '../api/auth-client';
import type { AuthSession } from '../api/types';
import { sessionQueryKey } from './keys';
import { SessionContext, type SessionState } from './session-context';

export interface SessionProviderProps {
  children: ReactNode;
  /** Cliente del BFF. Por defecto `createAuthClient({ baseUrl })`. */
  client?: AuthClient;
  baseUrl?: string;
  /** Intervalo de re-lectura en ms; `false` lo desactiva. Por defecto 5 min. */
  refetchInterval?: number | false;
  /** Re-lee al recuperar el foco. Por defecto `true`. */
  refetchOnWindowFocus?: boolean;
  /** Renueva la sesión esta cantidad de ms antes de `expiresAt`. Por defecto 60 s; `0` desactiva. */
  refreshSkewMs?: number;
  /** Navegación completa (usada con `endSessionUrl`). Por defecto `window.location.assign`. */
  redirect?: (url: string) => void;
  /** Se invoca tras un logout sin `endSessionUrl`. */
  onLoggedOut?: () => void;
}

const MAX_TIMER_MS = 2 ** 31 - 1;

function isUnauthorized(error: unknown): boolean {
  return error instanceof ProblemError && error.status === 401;
}

/** `GET /session`; un 401 es estado anónimo (`null`), no un error. */
async function readSession(client: AuthClient): Promise<AuthSession | null> {
  try {
    return await client.session();
  } catch (error) {
    if (isUnauthorized(error)) return null;
    throw error;
  }
}

const isSessionKey = (key: readonly unknown[]): boolean =>
  sessionQueryKey.every((part, index) => key[index] === part);

function deriveStatus(
  loading: boolean,
  failed: boolean,
  session: AuthSession | null,
): SessionState['status'] {
  if (loading) return 'loading';
  if (session) return 'authenticated';
  return failed ? 'error' : 'anonymous';
}

/**
 * Refresh proactivo: una renovación `refreshSkewMs` antes de `expiresAt` y una re-lectura al expirar.
 * Cada `expiresAt` programa sus timers una sola vez: si la renovación extiende la sesión el efecto se
 * reprograma; si no, no hay bucle y la re-lectura al expirar decide (401 => anónimo).
 */
function useProactiveRefresh(
  expiresAt: number | undefined,
  refreshSkewMs: number,
  client: AuthClient,
  applySession: (next: AuthSession | null) => unknown,
) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (expiresAt === undefined || refreshSkewMs <= 0) return undefined;
    const until = (target: number) => Math.min(Math.max(target - Date.now(), 0), MAX_TIMER_MS);
    const renew = setTimeout(
      () => {
        client.refresh().then(
          (fresh) => applySession(fresh),
          (error: unknown) => {
            if (isUnauthorized(error)) applySession(null);
            else void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
          },
        );
      },
      until(expiresAt - refreshSkewMs),
    );
    const expire = setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    }, until(expiresAt));
    return () => {
      clearTimeout(renew);
      clearTimeout(expire);
    };
  }, [expiresAt, refreshSkewMs, client, queryClient, applySession]);
}

/**
 * Mantiene la sesión del BFF en TanStack Query: lectura inicial, refetch por foco e intervalo,
 * refresh proactivo antes de `expiresAt` y manejo de 401 como estado anónimo.
 * Requiere un `QueryClientProvider` ancestro.
 */
export function SessionProvider({
  children,
  client: clientProp,
  baseUrl,
  refetchInterval = 5 * 60_000,
  refetchOnWindowFocus = true,
  refreshSkewMs = 60_000,
  redirect = (url) => window.location.assign(url),
  onLoggedOut,
}: SessionProviderProps) {
  const queryClient = useQueryClient();
  const client = useMemo(
    () => clientProp ?? createAuthClient(baseUrl ? { baseUrl } : {}),
    [clientProp, baseUrl],
  );

  const query = useQuery<AuthSession | null>({
    queryKey: sessionQueryKey,
    queryFn: () => readSession(client),
    retry: (count, error) => !isUnauthorized(error) && count < 1,
    refetchInterval,
    refetchOnWindowFocus,
    staleTime: 30_000,
  });

  const session = query.data ?? null;
  // `failed`: la lectura falló y no hay ningún dato previo (ni sesión ni 401); no se asume anónimo.
  const status = deriveStatus(
    query.isPending && !query.isError,
    query.isError && query.data === undefined,
    session,
  );

  const applySession = useCallback(
    (next: AuthSession | null) => queryClient.setQueryData(sessionQueryKey, next),
    [queryClient],
  );

  useProactiveRefresh(session?.expiresAt, refreshSkewMs, client, applySession);

  const refresh = useCallback(
    () =>
      queryClient.fetchQuery({
        queryKey: sessionQueryKey,
        queryFn: () => readSession(client),
        staleTime: 0,
      }),
    [client, queryClient],
  );

  const logout = useCallback(async () => {
    let endSessionUrl: string | null = null;
    try {
      ({ endSessionUrl } = await client.logout());
    } catch (error) {
      // 401: la sesión ya no existe en el BFF; cualquier otro error se propaga.
      if (!isUnauthorized(error)) throw error;
    }
    // Con `endSessionUrl` se navega primero al IdP: así el redirect de RequireAuth no compite con él.
    if (endSessionUrl) redirect(endSessionUrl);
    applySession(null);
    queryClient.removeQueries({ predicate: (q) => !isSessionKey(q.queryKey) });
    if (!endSessionUrl) onLoggedOut?.();
  }, [client, queryClient, applySession, redirect, onLoggedOut]);

  const hasPermission = useCallback(
    (required: Permission | readonly Permission[], mode?: PermissionMode) =>
      session ? evaluate(session.permissions, required, mode) : false,
    [session],
  );

  const value = useMemo<SessionState>(
    () => ({
      status,
      session,
      error: query.error,
      refresh,
      logout,
      hasPermission,
      applySession,
      client,
    }),
    [status, session, query.error, refresh, logout, hasPermission, applySession, client],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
