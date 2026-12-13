# Implementación paso a paso

Guía para integrar `@josepanz/konnectere-auth-web` (versión `1.0.4`, según `package.json:3`) en una aplicación host desde cero. Los ejemplos de código se compilan con TypeScript contra el fuente del paquete (ver [README.md](./README.md#verificación-de-los-ejemplos)).

Antes de empezar, leer [referencia.md](./referencia.md) para la API y [session-flow.md](./session-flow.md) para el flujo de sesión.

## 0. Requisitos

Fuente: `package.json` del paquete.

| Requisito                 | Valor                              | Fuente                    |
| ------------------------- | ---------------------------------- | ------------------------- |
| Node                      | `>=24`                             | `package.json:8-10`       |
| Gestor de paquetes        | **pnpm** (el repo declara `pnpm@12.29.0`) | `package.json:7`   |
| `react` / `react-dom`     | `^19.2.0`                          | `package.json:50-58`      |
| `react-router`            | `^8.5.0`                           | `package.json:50-58`      |
| `@tanstack/react-query`   | `^5.0.0`                           | `package.json:50-58`      |
| `@tanstack/react-table`   | `^9.3.0`                           | `package.json:50-58`      |
| `react-hook-form`         | `^7.60.0`                          | `package.json:50-58`      |
| `@konnectere/contracts`   | `^1.1.0`                           | `package.json:50-58`      |
| `@konnectere/ui`          | `^1.0.2`                           | `package.json:50-58`      |

Dependencias propias del paquete: `zod` y `@hookform/resolvers` (`package.json:60-63`). No hace falta instalarlas.

## 1. Configurar el registro privado

El paquete está publicado en GitHub Packages bajo el scope `@josepanz`. Fuente del procedimiento: `CONTRIBUTING.md:36-52` y `README.md:17-22`.

1. En el `.npmrc` del proyecto consumidor, declarar sólo el registry:

   ```ini
   @josepanz:registry=https://npm.pkg.github.com
   ```

2. El token de lectura de paquetes **no** va en el `.npmrc`. Se pasa por variable de entorno, con el nombre de la clave de pnpm:

   - Local: la variable se llama `npm_config_//npm.pkg.github.com/:_authToken`. Se puede cargar desde `gh auth token` (la salida del comando no se guarda en disco):

     ```bash
     env "npm_config_//npm.pkg.github.com/:_authToken=$(gh auth token)" pnpm install
     ```

     ```powershell
     ${env:npm_config_//npm.pkg.github.com/:_authToken} = (gh auth token)
     pnpm install
     ```

   - CI: el token se toma de la variable `NODE_AUTH_TOKEN` (`CONTRIBUTING.md:52`, `konnectere-shell/.gitlab-ci.yml:40`). pnpm 12 no interpola `${NODE_AUTH_TOKEN}` en el `.npmrc` del proyecto (`CONTRIBUTING.md:38-39`).

El token necesita permiso `read:packages`.

## 2. Instalar con alias de importación

El paquete se instala con un **alias**: en el proyecto se importa como `@konnectere/auth-web`, pero el paquete real es `@josepanz/konnectere-auth-web`. El patrón es el mismo que usa el repo para sus herramientas (`package.json:64-80`, por ejemplo `"@konnectere/eslint-config": "npm:@josepanz/konnectere-eslint-config@^1.5.0"`).

Comando (pnpm):

```bash
pnpm add "@konnectere/auth-web@npm:@josepanz/konnectere-auth-web@^1.0.4"
pnpm add "@konnectere/contracts@npm:@josepanz/konnectere-contracts@^1.5.0" "@konnectere/ui@npm:@josepanz/konnectere-ui@^1.0.2"
pnpm add react@^19.2.0 react-dom@^19.2.0 react-router@^8.5.0 @tanstack/react-query@^5.0.0 @tanstack/react-table@^9.3.0 react-hook-form@^7.60.0
```

Entradas equivalentes en `package.json` del host (sección `dependencies`, como en el shell, `konnectere-shell/package.json:38-40`):

```json
{
  "dependencies": {
    "@konnectere/auth-web": "npm:@josepanz/konnectere-auth-web@^1.0.4",
    "@konnectere/contracts": "npm:@josepanz/konnectere-contracts@^1.5.0",
    "@konnectere/ui": "npm:@josepanz/konnectere-ui@^1.0.2",
    "@tanstack/react-query": "^5.0.0",
    "@tanstack/react-table": "^9.3.0",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "react-hook-form": "^7.60.0",
    "react-router": "^8.5.0"
  }
}
```

Notas:

- Las versiones de `@konnectere/contracts` y `@konnectere/ui` son las mismas que usa el repo como `devDependencies` (`package.json:64-80`). El mínimo de peers es `^1.1.0` y `^1.0.2`.
- `konnectere-admin-web` declara el mismo alias en `devDependencies` (`konnectere-admin-web/package.json:68`). Elijan `dependencies` o `devDependencies` según cómo consuma el host el paquete. Lo que el código exige es que el host tenga las peers instaladas.
- Versión: el shell declara `1.0.4-beta.1` (`konnectere-shell/package.json:40`). Confirmen con `pnpm list @konnectere/auth-web` qué versión resuelve su proyecto.

## 3. Estilos (Tailwind 4)

Los componentes propios usan utilidades de Tailwind sobre los tokens de `@konnectere/ui`. En el CSS de entrada del host (`README.md:46-55`):

```css
@import 'tailwindcss';
@import '@konnectere/ui/theme.css';
@source '../node_modules/@konnectere/ui/dist';
@source '../node_modules/@konnectere/auth-web/dist';
```

Sin el `@source` de `auth-web/dist`, Tailwind no genera las clases del paquete.

## 4. Configurar `SessionProvider`

`SessionProvider` es el único lugar que consulta la sesión. Debe montarse **una vez** en el host, dentro de `QueryClientProvider` (`src/session/session-provider.tsx:91`).

Lo que el código hace con la configuración:

| Qué configurar                | Por qué / qué lee el código                                                                                          | Fuente                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Base URL del BFF              | Sin `baseUrl` ni `client`, usa `/api/auth/v1`. Ese prefijo debe enrutarse al auth-bff (ej. con proxy del host).        | `src/api/auth-client.ts:14`, `:48-50` |
| `client`                      | Si se pasa, se usa tal cual y `baseUrl` se ignora.                                                                     | `session-provider.tsx:95`, `:104-107` |
| `refetchInterval`             | Re-lee `GET /session` cada 5 min por defecto. `false` lo desactiva.                                                    | `session-provider.tsx:97`           |
| `refetchOnWindowFocus`        | `true` por defecto.                                                                                                    | `session-provider.tsx:98`           |
| `refreshSkewMs`               | Renueva con `POST /refresh` 60 s antes de `expiresAt`. `0` desactiva la renovación.                                     | `session-provider.tsx:99`, `:64`    |
| `onLoggedOut`                 | Se llama tras un logout **sin** `endSessionUrl`. Úsenla para navegar a `/auth/logged-out`.                              | `session-provider.tsx:101`, `:150`  |
| `redirect`                    | Se usa para navegar al `endSessionUrl` del IdP. Por defecto `window.location.assign`.                                  | `session-provider.tsx:100`, `:147`  |

Además, el host necesita un `ModuleContext` para `authModule.init` (ver paso 5): `http`, `env`, `events` y `session`. `session` se crea con `createSessionReader(queryClient)` (`src/session/session-reader.ts:7`).

## 5. Montar el módulo y las rutas

`authModule` (`src/module.tsx:20-82`) trae las rutas. Ojo con dos cosas:

- `init(ctx)` guarda `ctx.http` y `ctx.i18n.locale`. Ver Limitaciones 1 y 2 en [referencia.md](./referencia.md#limitaciones-conocidas): ni las etiquetas de navegación cambian con el locale, ni la sesión usa `ctx.http`.
- Las rutas son relativas a `authModule.basePath` (`/auth`).

Rutas que expone el manifest:

| Ruta (en el host)        | Tipo    | Fuente                       |
| ------------------------ | ------- | ---------------------------- |
| `/auth/login`            | pública | `module.tsx:52`              |
| `/auth/forgot-password`  | pública | `module.tsx:53`              |
| `/auth/reset-password`   | pública | `module.tsx:54`              |
| `/auth/logged-out`       | pública | `module.tsx:55`              |
| `/auth/profile`          | privada (`RequireAuth`) | `module.tsx:58-65`  |
| `/auth/security`         | privada (`RequireAuth`) | `module.tsx:66-73`  |

## 6. Ejemplo completo de host (con ruta protegida y logout)

Este archivo monta todo lo anterior. Fuente de los patrones: `dev/main.tsx` y `konnectere-shell/src/main.tsx:39-54`.

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, Outlet, RouterProvider, createBrowserRouter, type RouteObject } from 'react-router';
import { ThemeProvider } from '@konnectere/ui';
import {
  authModule,
  createSessionReader,
  RequireAuth,
  SessionProvider,
} from '@konnectere/auth-web';
import { createEventBus, createFetchHttpClient } from '@konnectere/contracts';

const queryClient = new QueryClient();
const session = createSessionReader(queryClient);

// init(ctx): el módulo guarda ctx.http y fija el locale. Llamarlo una sola vez, antes de renderizar.
void authModule.init?.({
  http: createFetchHttpClient({ moduleId: 'auth' }),
  env: {},
  events: createEventBus(),
  session,
  i18n: { locale: 'es' },
});

function Home() {
  return <h1>Inicio</h1>;
}

function Layout() {
  return (
    <main>
      <nav>
        <Link to="/">Inicio</Link> <Link to="/auth/profile">Perfil</Link>
      </nav>
      <Outlet />
    </main>
  );
}

const authRoutes: RouteObject[] = [
  ...(authModule.routes.public ?? []),
  ...authModule.routes.private,
];

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        index: true,
        element: (
          <RequireAuth>
            <Home />
          </RequireAuth>
        ),
      },
      { path: authModule.basePath.slice(1), children: authRoutes },
    ],
  },
]);

const container = document.getElementById('root');
if (!container) throw new Error('Falta #root');

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <SessionProvider
          baseUrl="/api/auth/v1"
          onLoggedOut={() => void router.navigate('/auth/logged-out')}
        >
          <RouterProvider router={router} />
        </SessionProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
```

## 7. Flujo de login y callbacks

El login lo implementa el módulo en `/auth/login`. El host sólo tiene que enviar a esa ruta con `returnTo`. Fuente: `src/pages/login-page.tsx`.

1. **Entrada**: la ruta protegida redirige a `/auth/login?returnTo=<ruta codificada>` (`src/session/guards.tsx:33-34`). Cualquier enlace propio puede hacer lo mismo.
2. **Proveedores**: la página llama `GET /providers` (`auth-client.ts:55-58`). Los de `flow: 'redirect'` (OIDC) son botones `<a href>` a `/api/auth/v1/login/<id>?returnTo=…` (`login-page.tsx:153-161`). El local (`flow: 'credentials'`) es un formulario.
3. **OIDC**: navegación completa al BFF. El redirect al IdP y el regreso los hace el BFF (fuera de este repo). Si el callback falla, la página de login espera el parámetro `error` en la URL y muestra un aviso (`login-page.tsx:184-190`).
4. **Login local**: `POST /login/local` con `{ identifier, password, provider, returnTo }` (`login-page.tsx:62-67`). Éxito: `applySession(result.session)` y navegación a `safeReturnTo(result.returnTo ?? returnTo)` (`login-page.tsx:68-70`). Error: 401 → credenciales inválidas; 400 → datos inválidos; otro → error genérico (`login-page.tsx:33-37`).
5. **Retorno**: si ya hay sesión, `/auth/login` redirige a `returnTo` (`login-page.tsx:182`).

Ejemplo del enlace de ingreso desde una página propia del host:

```tsx
import { authPaths, useSession } from '@konnectere/auth-web';

export function IngresarLink() {
  const { status } = useSession();
  if (status === 'authenticated') return null;

  const returnTo = `${window.location.pathname}${window.location.search}`;
  return <a href={`${authPaths.login}?returnTo=${encodeURIComponent(returnTo)}`}>Ingresar</a>;
}
```

Para ir directo a un IdP OIDC sin pasar por la pantalla del módulo, use `client.providers()` y `client.loginUrl(id, returnTo)` (`auth-client.ts:59-62`). El `id` sale de `GET /providers`.

> Nota: `providersQueryKey` no es export público (`src/index.ts`). Usen su propia clave de TanStack Query, como en el ejemplo siguiente.

```tsx
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@konnectere/auth-web';

export function OidcButtons({ returnTo }: { returnTo: string }) {
  const { client } = useSession();
  const providers = useQuery({
    queryKey: ['app', 'auth', 'providers'],
    queryFn: () => client.providers(),
  });

  return (
    <ul>
      {(providers.data ?? [])
        .filter((p) => p.flow === 'redirect')
        .map((p) => (
          <li key={p.id}>
            <a href={client.loginUrl(p.id, returnTo)}>Continuar con {p.displayName}</a>
          </li>
        ))}
    </ul>
  );
}
```

## 8. Casos de uso completos

### Caso de uso: ruta protegida con permiso

Combinar `RequireAuth` (sesión) y `RequirePermission` (permiso). `RequireAuth` redirige; `RequirePermission` muestra 403 sin redirigir (`src/session/guards.tsx:39-65`).

```tsx
import { RequireAuth, RequirePermission, usePermission } from '@konnectere/auth-web';

function ContactsList() {
  const canCreate = usePermission('crm:contacts.create');
  return (
    <section>
      <h1>Contactos</h1>
      {canCreate ? <button type="button">Nuevo contacto</button> : null}
    </section>
  );
}

export function ContactsRoute() {
  return (
    <RequireAuth>
      <RequirePermission permission="crm:contacts.read" forbidden={<p>Sin acceso a contactos.</p>}>
        <ContactsList />
      </RequirePermission>
    </RequireAuth>
  );
}
```

Con este bloque en un router, `ContactsRoute` se debe registrar como ruta hija del `Layout` del paso 6.

### Caso de uso: pantalla de perfil propia

El módulo ya trae `/auth/profile`. Si el host quiere otra pantalla, use `useSession()`. Para refrescar permisos, llame `client.refreshPermissions()` y aplique la sesión devuelta con `applySession` (`src/pages/profile-page.tsx:115-126` hace lo mismo).

```tsx
import { useState } from 'react';
import { groupPermissionsByModule, useSession } from '@konnectere/auth-web';

export function MiPerfil() {
  const { status, session, client, applySession } = useSession();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'loading') return <p>Cargando…</p>;
  if (!session) return <p>Sin sesión.</p>;

  async function refrescarPermisos() {
    setBusy(true);
    setMessage(null);
    try {
      applySession(await client.refreshPermissions());
      setMessage('Permisos actualizados.');
    } catch {
      setMessage('No pudimos actualizar los permisos.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article>
      <h1>{session.displayName ?? session.username}</h1>
      <p>Proveedor: {session.provider}</p>
      <p>Expira: {new Date(session.expiresAt).toLocaleString()}</p>
      <button type="button" disabled={busy} onClick={() => void refrescarPermisos()}>
        Refrescar permisos
      </button>
      {message ? <p role="status">{message}</p> : null}
      {groupPermissionsByModule(session.permissions).map((group) => (
        <section key={group.module}>
          <h2>{group.module}</h2>
          <ul>
            {group.permissions.map((permission) => (
              <li key={permission}>{permission}</li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
```

### Caso de uso: logout

`logout()` hace `POST /logout`. Si el BFF devuelve `endSessionUrl`, el provider navega a esa URL (cierre en el IdP). Si no, llama a `onLoggedOut` (`src/session/session-provider.tsx:138-151`). El error no-401 se propaga (ver Limitación 5 en [referencia.md](./referencia.md#limitaciones-conocidas)).

```tsx
import { useState } from 'react';
import { useSession } from '@konnectere/auth-web';

export function LogoutButton() {
  const { logout } = useSession();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function salir() {
    setPending(true);
    setFailed(false);
    try {
      await logout();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button type="button" disabled={pending} onClick={() => void salir()}>
        Salir
      </button>
      {failed ? <p role="alert">No pudimos cerrar la sesión.</p> : null}
    </div>
  );
}
```

## 9. Module Federation (opcional)

`vite.remote.config.ts` construye el paquete como remote de Module Federation (ADR 0002 citado en el archivo). Expone `./module` (default export = `KonnectereModule`) desde `src/module.tsx`, con `remoteEntry.js` en `dist-remote/` (`vite.remote.config.ts:14-36`).

Los compartidos son singleton: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@konnectere/ui` y `@konnectere/contracts` (`vite.remote.config.ts:21-29`). Si el host no comparte exactamente esas instancias, `useSession` lanza ("useSession requiere <SessionProvider>"). El shell tiene un fixture de e2e que comprueba este caso (`konnectere-shell/e2e/remote-fixture/module.tsx:6`).

Comando: `pnpm build:remote` (`package.json:39`). Este build **no** entra en el paquete npm (`package.json:22-26` publica sólo `dist`).

El shell carga remotes sólo con `MF_ENABLED` y la URL de registro `REMOTES_URL` (`konnectere-shell/src/bootstrap.ts:70-71`).

## 10. Desarrollo local del paquete

Para trabajar en el repo `konnectere-auth-web` (no en el host):

```bash
pnpm install
pnpm dev          # vite --config vite.dev.config.ts, http://localhost:5173
pnpm test         # vitest run --coverage
pnpm verify       # lint, typecheck, test, build y verify:forbidden
```

Fuente: `package.json:35-50`. `pnpm dev` proxea `/api/auth` al BFF indicado en la variable `AUTH_BFF_URL` (por defecto `http://localhost:3001`, `vite.dev.config.ts:6`, `:15`).
