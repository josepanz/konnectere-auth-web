export { authModule, default } from './module';
export {
  createAuthClient,
  DEFAULT_AUTH_BASE_URL,
  type AuthClient,
  type CreateAuthClientOptions,
} from './api/auth-client';
export type {
  AuthProvider,
  AuthSession,
  ForgotPasswordInput,
  LocalLoginInput,
  LocalLoginResult,
  LoginEvent,
  LoginEventsPage,
  LoginEventsQuery,
  LogoutResult,
  ResetPasswordInput,
} from './api/types';
export { SessionProvider, type SessionProviderProps } from './session/session-provider';
export {
  useSession,
  usePermission,
  type SessionState,
  type SessionStatus,
} from './session/session-context';
export {
  RequireAuth,
  RequirePermission,
  type RequireAuthProps,
  type RequirePermissionProps,
} from './session/guards';
export { createSessionReader } from './session/session-reader';
export { sessionQueryKey } from './session/keys';
export { I18nProvider, messagesFor } from './i18n/i18n';
export { catalogs, en, es, type Messages } from './i18n/messages';
export { AUTH_BASE_PATH, authPaths } from './lib/paths';
export { groupPermissionsByModule } from './lib/permissions';
