import type { Session } from '@konnectere/contracts';

/** Sesión del BFF: contrato `Session` más el avatar opcional. */
export type AuthSession = Session & { avatarUrl?: string | undefined };

export interface AuthProvider {
  id: string;
  type: 'oidc' | 'local';
  displayName: string;
  /** Clave del registro de iconos de la UI. */
  icon?: string | undefined;
  flow: 'redirect' | 'credentials';
}

export interface LocalLoginInput {
  identifier: string;
  password: string;
  provider?: string | undefined;
  returnTo?: string | undefined;
}

export interface LocalLoginResult {
  session: AuthSession;
  returnTo?: string | undefined;
}

export interface ForgotPasswordInput {
  identifier: string;
  provider?: string | undefined;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
  provider?: string | undefined;
}

export interface LogoutResult {
  endSessionUrl: string | null;
}

export interface LoginEvent {
  id: string;
  type: string;
  provider: string | null;
  method: string | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface LoginEventsPage {
  items: LoginEvent[];
  nextCursor: string | null;
}

export interface LoginEventsQuery {
  limit?: number | undefined;
  cursor?: string | undefined;
}
