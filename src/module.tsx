import { defineModule, type KonnectereModule } from '@konnectere/contracts';
import { setModuleHttp } from './api/default-client';
import { messagesFor, setLocale } from './i18n/i18n';
import { AUTH_BASE_PATH, authPaths } from './lib/paths';
import { ForgotPasswordPage } from './pages/forgot-password-page';
import { LoggedOutPage } from './pages/logged-out-page';
import { LoginPage } from './pages/login-page';
import { ProfilePage } from './pages/profile-page';
import { ResetPasswordPage } from './pages/reset-password-page';
import { SecurityPage } from './pages/security-page';
import { RequireAuth } from './session/guards';

const t = messagesFor('es');

/**
 * Manifest `KonnectereModule` del MFE de autenticación.
 * Rutas relativas a `basePath` (`/auth`): `login`, `forgot-password`, `reset-password`, `logged-out` (públicas)
 * y `profile`, `security` (privadas). Requiere `SessionProvider` y `QueryClientProvider` en el host.
 */
export const authModule: KonnectereModule = defineModule({
  id: 'auth',
  displayName: 'Autenticación',
  version: __AUTH_WEB_VERSION__,
  basePath: AUTH_BASE_PATH,
  navigation: [
    {
      id: 'auth-account',
      label: t.nav.account,
      path: authPaths.profile,
      icon: 'user',
      order: 900,
      children: [
        {
          id: 'auth-profile',
          label: t.nav.profile,
          path: authPaths.profile,
          icon: 'user',
          order: 1,
        },
        {
          id: 'auth-security',
          label: t.nav.security,
          path: authPaths.security,
          icon: 'shield',
          order: 2,
        },
      ],
    },
  ],
  routes: {
    public: [
      { path: 'login', element: <LoginPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'logged-out', element: <LoggedOutPage /> },
    ],
    private: [
      {
        path: 'profile',
        element: (
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        ),
      },
      {
        path: 'security',
        element: (
          <RequireAuth>
            <SecurityPage />
          </RequireAuth>
        ),
      },
    ],
  },
  init(ctx) {
    setModuleHttp(ctx.http);
    setLocale(ctx.i18n?.locale);
  },
});

export default authModule;
