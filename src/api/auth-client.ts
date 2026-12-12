import { createFetchHttpClient, type HttpClient } from '@konnectere/contracts';
import type {
  AuthProvider,
  AuthSession,
  ForgotPasswordInput,
  LocalLoginInput,
  LocalLoginResult,
  LoginEventsPage,
  LoginEventsQuery,
  LogoutResult,
  ResetPasswordInput,
} from './types';

export const DEFAULT_AUTH_BASE_URL = '/api/auth/v1';

export interface AuthClient {
  readonly baseUrl: string;
  /** Proveedores de login habilitados. */
  providers(): Promise<AuthProvider[]>;
  /** URL de navegación completa para iniciar login OIDC (el BFF responde 302 al IdP). */
  loginUrl(providerId: string, returnTo?: string): string;
  loginLocal(input: LocalLoginInput): Promise<LocalLoginResult>;
  forgotPassword(input: ForgotPasswordInput): Promise<void>;
  resetPassword(input: ResetPasswordInput): Promise<void>;
  /** Sesión actual; lanza `ProblemError` 401 si no hay sesión. */
  session(): Promise<AuthSession>;
  refresh(): Promise<AuthSession>;
  refreshPermissions(): Promise<AuthSession>;
  logout(): Promise<LogoutResult>;
  loginEvents(query?: LoginEventsQuery): Promise<LoginEventsPage>;
}

export interface CreateAuthClientOptions {
  /** Por defecto `/api/auth/v1`. Se ignora si se pasa `http`. */
  baseUrl?: string;
  /** Cliente HTTP (ej. `ctx.http` del `ModuleContext`). Por defecto, `createFetchHttpClient`. */
  http?: HttpClient;
}

/** Quita las barras finales sin regex (evita backtracking superlineal). */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') end -= 1;
  return value.slice(0, end);
}

/** Cliente tipado del BFF de autenticación. */
export function createAuthClient(options: CreateAuthClientOptions = {}): AuthClient {
  const http =
    options.http ?? createFetchHttpClient({ baseUrl: options.baseUrl ?? DEFAULT_AUTH_BASE_URL });
  const base = trimTrailingSlashes(http.baseUrl);

  return {
    baseUrl: http.baseUrl,
    async providers() {
      const body = await http.get<{ providers: AuthProvider[] }>('/providers');
      return body.providers;
    },
    loginUrl(providerId, returnTo) {
      const url = `${base}/login/${encodeURIComponent(providerId)}`;
      return returnTo ? `${url}?returnTo=${encodeURIComponent(returnTo)}` : url;
    },
    loginLocal: (input) => http.post<LocalLoginResult>('/login/local', input),
    async forgotPassword(input) {
      await http.post('/password/forgot', input);
    },
    async resetPassword(input) {
      await http.post('/password/reset', input);
    },
    session: () => http.get<AuthSession>('/session'),
    refresh: () => http.post<AuthSession>('/refresh'),
    refreshPermissions: () => http.post<AuthSession>('/session/permissions/refresh'),
    logout: () => http.post<LogoutResult>('/logout'),
    loginEvents: (query) =>
      http.get<LoginEventsPage>('/me/login-events', {
        query: { limit: query?.limit, cursor: query?.cursor },
      }),
  };
}
