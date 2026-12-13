import type { Permission, PermissionMode } from '@konnectere/contracts';
import { ErrorState, Spinner } from '@konnectere/ui';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { authPaths } from '../lib/paths';
import { useSession } from './session-context';
import { useAuthT } from '../i18n/use-auth-t';

export interface RequireAuthProps {
  children: ReactNode;
  /** Qué mostrar mientras se resuelve la sesión. Por defecto un spinner. */
  fallback?: ReactNode;
  /** Qué mostrar si la sesión no pudo leerse (red, 5xx). Por defecto un `ErrorState` con reintento. */
  errorFallback?: ReactNode;
  /** Ruta del login del host. Por defecto `/auth/login`. */
  loginPath?: string;
}

/**
 * Renderiza `children` sólo con sesión; sin sesión (401) redirige a `<loginPath>?returnTo=<ubicación actual>`.
 * Si la lectura de la sesión falla por otra causa (red, 5xx) no redirige: muestra un error con reintento.
 */
export function RequireAuth({
  children,
  fallback,
  errorFallback,
  loginPath = authPaths.login,
}: RequireAuthProps) {
  const { status, refresh } = useSession();
  const t = useAuthT();
  const location = useLocation();
  if (status === 'loading') {
    return (
      <>
        {fallback ?? (
          <div className="flex justify-center p-12">
            <Spinner />
          </div>
        )}
      </>
    );
  }
  if (status === 'error') {
    return (
      <>
        {errorFallback ?? (
          <ErrorState
            title={t('guard.sessionErrorTitle')}
            description={t('guard.sessionErrorDescription')}
            retryLabel={t('common.retry')}
            onRetry={() => {
              refresh().catch(() => undefined);
            }}
          />
        )}
      </>
    );
  }
  if (status === 'anonymous') {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`${loginPath}?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }
  return <>{children}</>;
}

export interface RequirePermissionProps {
  permission: Permission | readonly Permission[];
  mode?: PermissionMode;
  children: ReactNode;
  /** Qué mostrar sin permiso. Por defecto un `ErrorState` de acceso denegado. */
  forbidden?: ReactNode;
}

/** Muestra `children` si la sesión cubre el permiso; si no, un 403. No redirige (eso es `RequireAuth`). */
export function RequirePermission({
  permission,
  mode,
  children,
  forbidden,
}: RequirePermissionProps) {
  const { status, hasPermission } = useSession();
  const t = useAuthT();
  if (status === 'loading' || status === 'error') return null;
  if (hasPermission(permission, mode)) return <>{children}</>;
  return (
    <>
      {forbidden ?? (
        <ErrorState
          title={t('guard.forbiddenTitle')}
          description={t('guard.forbiddenDescription')}
        />
      )}
    </>
  );
}
