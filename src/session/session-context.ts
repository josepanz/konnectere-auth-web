import type { Permission, PermissionMode } from '@konnectere/contracts';
import { createContext, useContext } from 'react';
import type { AuthClient } from '../api/auth-client';
import type { AuthSession } from '../api/types';

/**
 * `error`: la lectura inicial falló con algo distinto de 401 (red, 5xx) y no hay sesión conocida.
 * No equivale a anónimo: `RequireAuth` no redirige al login y ofrece reintentar con `refresh()`.
 */
export type SessionStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';

export interface SessionState {
  status: SessionStatus;
  session: AuthSession | null;
  /** Último error no-401 al leer la sesión (red, 5xx); `null` si no hubo. */
  error: unknown;
  /**
   * Re-lee la sesión del BFF (`GET /session`). No renueva tokens ni extiende la sesión por sí
   * mismo (el BFF desliza el vencimiento al leer); la renovación explícita (`POST /refresh`) es
   * `client.refresh()`, que el provider invoca solo antes de `expiresAt`. Rechaza si la lectura falla.
   */
  refresh: () => Promise<AuthSession | null>;
  /** Cierra la sesión; respeta `endSessionUrl` del IdP. */
  logout: () => Promise<void>;
  /** `true` si la sesión cubre el/los permisos (`any` por defecto). Anónimo => `false`. */
  hasPermission: (required: Permission | readonly Permission[], mode?: PermissionMode) => boolean;
  /** Aplica una sesión recién obtenida (login, refresh de permisos) sin otra ida al BFF. */
  applySession: (session: AuthSession | null) => void;
  client: AuthClient;
}

export const SessionContext = createContext<SessionState | null>(null);

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession requiere <SessionProvider>');
  return value;
}

/** Atajo reactivo: `const canEdit = usePermission('crm:contacts.update')`. */
export function usePermission(
  required: Permission | readonly Permission[],
  mode?: PermissionMode,
): boolean {
  return useSession().hasPermission(required, mode);
}
