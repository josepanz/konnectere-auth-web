# konnectere-auth-web

> Guía técnica (referencia, implementación, troubleshooting y diagramas): [docs/guide/README.md](docs/guide/README.md)

[![CI](https://github.com/konnectere/konnectere-auth-web/actions/workflows/ci.yml/badge.svg)](https://github.com/konnectere/konnectere-auth-web/actions/workflows/ci.yml)
[![Release](https://github.com/konnectere/konnectere-auth-web/actions/workflows/release.yml/badge.svg)](https://github.com/konnectere/konnectere-auth-web/actions/workflows/release.yml)
![node](https://img.shields.io/badge/node-%3E%3D24-339933)
![license](https://img.shields.io/badge/license-MIT-blue)

> **English (short):** authentication micro frontend of the Konnectere platform. It ships (1) a **session runtime**
> (typed BFF client, `SessionProvider`, `useSession`, route guards, `SessionReader`) used by the shell and (2) a
> `KonnectereModule` manifest with login, password recovery, profile and security screens. Private package published
> to GitHub Packages as `@konnectere/konnectere-auth-web`, consumed through the pnpm alias `@konnectere/auth-web`.

MFE de autenticación de **Konnectere** (sesión y pantallas de acceso). Habla con [`konnectere-auth-bff`](https://github.com/konnectere/konnectere-auth-bff)
(`/api/auth/v1`): el token nunca llega al navegador, la sesión viaja en cookie httpOnly `<prefijo>_sid` y las mutaciones
llevan `X-CSRF-Token` (cookie `__Host-<prefijo>_csrf` o `<prefijo>_csrf`, prefijo `COOKIE_PREFIX` del shell; lo resuelve
`createFetchHttpClient` del contrato con `readCsrfToken()`).

## Instalación

Paquete **privado** (GitHub Packages, ver [ADR 0006](https://github.com/konnectere/konnectere-platform/blob/master/docs/adr/0006-scope-npm-alias.md)).

`.npmrc` del consumidor y token `read:packages` en `~/.npmrc` (pnpm 12 ignora `${VAR}` en el `.npmrc` del proyecto):

```ini
@konnectere:registry=https://npm.pkg.github.com
```

```json
{
  "dependencies": {
    "@konnectere/auth-web": "npm:@konnectere/konnectere-auth-web@^1.0.0",
    "@konnectere/contracts": "npm:@konnectere/konnectere-contracts@^1.1.0",
    "@konnectere/ui": "npm:@konnectere/konnectere-ui@^1.1.0",
    "@tanstack/react-query": "^5.0.0",
    "@tanstack/react-table": "^9.3.0",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "react-hook-form": "^7.60.0",
    "react-router": "^8.5.0"
  }
}
```

Peers: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@tanstack/react-table`, `react-hook-form`,
`@konnectere/ui`, `@konnectere/contracts`. Dependencias propias: `zod`, `@hookform/resolvers`.

### CSS

Los componentes propios usan utilidades de Tailwind sobre los tokens de `@konnectere/ui`. Con Tailwind 4 en el host:

```css
@import 'tailwindcss';
@import '@konnectere/ui/theme.css';
@source '../node_modules/@konnectere/ui/dist';
@source '../node_modules/@konnectere/auth-web/dist';
```

## Runtime de sesión

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { createFetchHttpClient, createEventBus } from '@konnectere/contracts';
import {
  authModule,
  createSessionReader,
  RequireAuth,
  RequirePermission,
  SessionProvider,
  useSession,
} from '@konnectere/auth-web';

const queryClient = new QueryClient();

// 1. El contexto de módulos del shell: `session` sale de la misma caché que usa SessionProvider.
const ctx = {
  http: createFetchHttpClient({ moduleId: 'auth' }),
  env: {},
  events: createEventBus(),
  session: createSessionReader(queryClient),
};
await authModule.init?.(ctx);

// 2. Rutas: públicas fuera de RequireAuth, privadas dentro.
const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        path: 'auth',
        children: [...(authModule.routes.public ?? []), ...authModule.routes.private],
      },
      {
        path: 'crm/contacts',
        element: (
          <RequireAuth>
            <RequirePermission permission="crm:contacts.read">
              <Contacts />
            </RequirePermission>
          </RequireAuth>
        ),
      },
    ],
  },
]);

// 3. Providers.
root.render(
  <QueryClientProvider client={queryClient}>
    <SessionProvider onLoggedOut={() => router.navigate('/auth/logged-out')}>
      <RouterProvider router={router} />
    </SessionProvider>
  </QueryClientProvider>,
);

function Layout() {
  const { status, session, hasPermission, logout } = useSession();
  // status: 'loading' | 'authenticated' | 'anonymous' | 'error' (error = fallo no-401 al leer la sesión; RequireAuth no redirige)
  // hasPermission('crm:contacts.update') / hasPermission(['a:b.c', 'd:e.f'], 'all')
  // logout(): POST /logout; si el BFF devuelve endSessionUrl navega al IdP.
  return /* ... */ null;
}
```

### API

| Export                                            | Descripción                                                                                                                                                                                                     |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createAuthClient({ baseUrl?, http? })`           | Cliente tipado: `providers`, `loginUrl`, `loginLocal`, `forgotPassword`, `resetPassword`, `session`, `refresh`, `refreshPermissions`, `logout`, `loginEvents`.                                                  |
| `<SessionProvider>`                               | `GET /session` con TanStack Query. Props: `client?`, `baseUrl?`, `refetchInterval` (5 min), `refetchOnWindowFocus` (true), `refreshSkewMs` (60 s), `redirect?`, `onLoggedOut?`. Requiere `QueryClientProvider`. |
| `useSession()`                                    | `{ status, session, error, refresh, logout, hasPermission, applySession, client }`.                                                                                                                             |
| `usePermission(p, mode?)`                         | Booleano reactivo (`mode` `'any'` por defecto; `platform:admin` concede todo).                                                                                                                                  |
| `<RequireAuth fallback? loginPath?>`              | Sin sesión redirige a `<loginPath>?returnTo=<ubicación>` (por defecto `/auth/login`).                                                                                                                           |
| `<RequirePermission permission mode? forbidden?>` | Sin permiso muestra un 403 (`ErrorState` de la UI).                                                                                                                                                             |
| `createSessionReader(queryClient)`                | `SessionReader` del contrato para `ModuleContext.session` (`current`, `can`, `subscribe`).                                                                                                                      |
| `authModule` / default                            | Manifest `KonnectereModule` (ver abajo).                                                                                                                                                                        |

Comportamiento: un 401 en `GET /session` es estado **anónimo** (no error); otros errores se exponen en `error`.
La sesión se renueva (`POST /refresh`) `refreshSkewMs` antes de `expiresAt`; si la renovación no extiende la sesión no
hay bucle: se re-lee al expirar. `logout()` limpia el resto de la caché de consultas.

## Manifest y rutas

`id: 'auth'`, `basePath: '/auth'`. Las rutas del manifest son relativas a `basePath`:

| Ruta (en el shell)      | Tipo    | Qué hace                                                                                                           |
| ----------------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| `/auth/login`           | pública | Botones por proveedor OIDC (`GET /providers`, ícono del registro de la UI) y formulario local; respeta `returnTo`. |
| `/auth/forgot-password` | pública | Pide el enlace; respuesta neutra.                                                                                  |
| `/auth/reset-password`  | pública | `?token=`; muestra la política; 422 se mapea al campo contraseña.                                                  |
| `/auth/logged-out`      | pública | Confirmación de cierre de sesión.                                                                                  |
| `/auth/profile`         | privada | Datos de sesión, proveedor y método, permisos agrupados por módulo, botón refrescar permisos.                      |
| `/auth/security`        | privada | Tabla de `login-events` (`DataTable`) con paginación por cursor ("Cargar más").                                    |

Navegación: "Mi cuenta" (`user`) con hijos Perfil (`user`) y Seguridad (`shield`). `init(ctx)` guarda `ctx.http` y
`ctx.i18n.locale`. `returnTo` sólo admite rutas relativas o del mismo origen.

## i18n

Todos los textos y aria-labels viven en el namespace `auth` (`src/i18n/messages.ts`, `defineMessages` de
`@konnectere/ui`) con `es` (default) y `en`. Las pantallas usan `useT('auth')`: el idioma lo decide el único
`I18nProvider` del host (el shell; en standalone, `dev/main.tsx` con un `LocaleSwitcher`). La navegación del manifest usa
`ctx.i18n.locale`. Para agregar un idioma, sumar un objeto al `defineMessages` con las mismas claves.

## Desarrollo standalone

```bash
# con konnectere-auth-bff corriendo en :3001 (ver su README y .env.template)
pnpm dev          # http://localhost:5173, proxy /api/auth -> AUTH_BFF_URL (por defecto http://localhost:3001)
```

La app `dev/` monta el módulo en un layout mínimo con `SessionProvider`. Para el login por OIDC, el BFF debe tener el
origen `http://localhost:5173` en su allowlist de `returnTo`/redirecciones.

## Module Federation (opcional, ADR 0002)

```bash
pnpm build:remote   # dist-remote/remoteEntry.js; expone ./module (default export = KonnectereModule)
```

Compartidos singleton: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@konnectere/ui`,
`@konnectere/contracts`. Verificado con `@module-federation/vite` 1.26 sobre Vite 8.

## Scripts

| Script                             | Qué hace                                       |
| ---------------------------------- | ---------------------------------------------- |
| `pnpm build`                       | Vite (ESM, `preserveModules`) + `.d.ts` (tsc)  |
| `pnpm lint` / `typecheck` / `test` | ESLint, `tsc --noEmit`, Vitest + cobertura 80% |
| `pnpm dev` / `build:remote`        | App standalone / remote de Module Federation   |
| `pnpm verify`                      | Todo lo anterior + términos prohibidos         |

## CI y releases

`CI` corre lint, typecheck, test y build. `Release` (semantic-release) publica en GitHub Packages: `master` = `latest`,
`qa` = `next` (dist-tag next), `develop` = `beta` (dist-tag beta). Ver [ARCHITECTURE.md](./ARCHITECTURE.md) y [CONTRIBUTING.md](./CONTRIBUTING.md).

## Licencia

MIT © 2026 José Panza.
