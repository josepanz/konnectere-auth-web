# Referencia de la API pública

Referencia de cada export de `@josepanz/konnectere-auth-web` (versión `1.0.4`, según `package.json`).

En los consumidores el paquete se importa con el alias `@konnectere/auth-web` (ver [implementacion.md](./implementacion.md)). Todos los ejemplos usan ese alias.

Las fuentes se citan como `ruta:línea` relativas a la raíz del repo `konnectere-auth-web`. Las líneas son aproximadas.

## Convenciones

- **Dónde se usa**: el paquete es React de navegador (usa `window.location`, hooks y `react-router`). Sólo tiene sentido en el **shell** o en un **MFE** que corra en el navegador. Ningún export se usa en un **BFF**: el BFF es el servidor al que llaman los endpoints de este paquete (ver `src/api/auth-client.ts`).
- **Dependencias del host**: `SessionProvider` requiere un `QueryClientProvider` ancestro (`src/session/session-provider.tsx:91`). Los componentes que llaman `useSession()` requieren un `SessionProvider` ancestro (`src/session/session-context.ts:26-30`).
- **Un solo `SessionProvider`**: lo monta el host (shell). El módulo `authModule` asume que el host ya lo tiene (`src/module.tsx:18`).

## Índice de exports

Fuente: `src/index.ts`.

| Export                                                                                                                                                                                 | Tipo                | Fuente               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------- |
| `authModule` (named) y `default`                                                                                                                                                       | `KonnectereModule`  | `src/index.ts:1`     |
| `createAuthClient`, `DEFAULT_AUTH_BASE_URL`                                                                                                                                            | función, constante  | `src/index.ts:2-7`   |
| `AuthClient`, `CreateAuthClientOptions`                                                                                                                                                | tipos               | `src/index.ts:5-6`   |
| `AuthProvider`, `AuthSession`, `ForgotPasswordInput`, `LocalLoginInput`, `LocalLoginResult`, `LoginEvent`, `LoginEventsPage`, `LoginEventsQuery`, `LogoutResult`, `ResetPasswordInput` | tipos               | `src/index.ts:8-19`  |
| `SessionProvider`, `SessionProviderProps`                                                                                                                                              | componente, tipo    | `src/index.ts:20`    |
| `useSession`, `usePermission`, `SessionState`, `SessionStatus`                                                                                                                         | hooks, tipos        | `src/index.ts:21-26` |
| `RequireAuth`, `RequirePermission`, `RequireAuthProps`, `RequirePermissionProps`                                                                                                       | componentes, tipos  | `src/index.ts:27-32` |
| `createSessionReader`                                                                                                                                                                  | función             | `src/index.ts:33`    |
| `sessionQueryKey`                                                                                                                                                                      | constante           | `src/index.ts:34`    |
| `I18nProvider`, `messagesFor`                                                                                                                                                          | componente, función | `src/index.ts:35`    |
| `catalogs`, `en`, `es`, `Messages`                                                                                                                                                     | constantes, tipo    | `src/index.ts:36`    |
| `AUTH_BASE_PATH`, `authPaths`                                                                                                                                                          | constantes          | `src/index.ts:37`    |
| `groupPermissionsByModule`                                                                                                                                                             | función             | `src/index.ts:38`    |

Los exports de `package.json` son sólo `"."` y `"./package.json"` (`package.json:15-21`). No hay imports profundos (`@konnectere/auth-web/dist/...`).

---

## SessionProvider

**Qué hace**: mantiene la sesión del BFF en TanStack Query (`GET /session`), con refetch por foco e intervalo, renovación proactiva antes de `expiresAt` y manejo de 401 como estado anónimo. Fuente: `src/session/session-provider.tsx:93-174`.

**Dónde**: shell (raíz de la app, dentro de `QueryClientProvider`). Ejemplo real: `konnectere-shell/src/main.tsx:41-48`. No se monta en un MFE.

### Props (`SessionProviderProps`)

Fuente de la interfaz: `src/session/session-provider.tsx:10-25`. Defaults: `src/session/session-provider.tsx:93-102`.

| Nombre                 | Tipo                    | Default                                        | Descripción                                                                                      | Fuente                                         |
| ---------------------- | ----------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| `children`             | `ReactNode`             | (requerido)                                    | Árbol que recibe el contexto.                                                                    | `session-provider.tsx:11`                      |
| `client`               | `AuthClient`            | `createAuthClient(baseUrl ? { baseUrl } : {})` | Cliente del BFF. Si se pasa, `baseUrl` se ignora.                                                | `session-provider.tsx:12-13`, `:104-107`       |
| `baseUrl`              | `string`                | `DEFAULT_AUTH_BASE_URL` (`/api/auth/v1`)       | Base del cliente por defecto. Se ignora si se pasa `client`.                                     | `session-provider.tsx:14`, `auth-client.ts:50` |
| `refetchInterval`      | `number \| false`       | `300000` (5 min)                               | Intervalo de re-lectura de `GET /session`. `false` lo desactiva.                                 | `session-provider.tsx:15-16`, `:97`, `:113`    |
| `refetchOnWindowFocus` | `boolean`               | `true`                                         | Re-lee la sesión al recuperar el foco.                                                           | `session-provider.tsx:17-18`, `:98`, `:114`    |
| `refreshSkewMs`        | `number`                | `60000`                                        | Renueva (`POST /refresh`) esta cantidad de ms antes de `expiresAt`. `0` desactiva la renovación. | `session-provider.tsx:19-20`, `:99`, `:64`     |
| `redirect`             | `(url: string) => void` | `(url) => window.location.assign(url)`         | Navegación completa usada cuando `logout` recibe `endSessionUrl`.                                | `session-provider.tsx:21-22`, `:100`, `:147`   |
| `onLoggedOut`          | `() => void`            | `undefined`                                    | Se invoca tras un logout **sin** `endSessionUrl`.                                                | `session-provider.tsx:23-24`, `:101`, `:150`   |

Valores fijos no configurables: `staleTime: 30_000` (`:115`) y `retry` (un reintento sólo para errores no-401, `:112`).

### Valor del contexto (`SessionState`)

Fuente: `src/session/session-context.ts:6-22`. Se obtiene con `useSession()`.

| Nombre          | Tipo                                                                                | Descripción                                                                                                                                                    | Fuente                                                       |
| --------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `status`        | `'loading' \| 'authenticated' \| 'anonymous' \| 'error'`                            | `loading` mientras la primera lectura está pendiente; `anonymous` si no hay sesión (401); `error` si la lectura falló con otra causa y no hay sesión conocida. | `session-context.ts:6`, `session-provider.tsx:46-49`, `:119` |
| `session`       | `AuthSession \| null`                                                               | Sesión actual o `null`.                                                                                                                                        | `session-context.ts:10`                                      |
| `error`         | `unknown`                                                                           | Último error no-401 al leer la sesión. `null` si no hubo.                                                                                                      | `session-context.ts:11`, `session-provider.tsx:163`          |
| `refresh`       | `() => Promise<AuthSession \| null>`                                                | Re-lee la sesión con `GET /session` (`fetchQuery`, `staleTime: 0`). **No** llama a `POST /refresh`.                                                            | `session-context.ts:13-14`, `session-provider.tsx:128-136`   |
| `logout`        | `() => Promise<void>`                                                               | `POST /logout`. Ver [session-flow.md](./session-flow.md#logout).                                                                                               | `session-context.ts:15-16`, `session-provider.tsx:138-151`   |
| `hasPermission` | `(required: Permission \| readonly Permission[], mode?: PermissionMode) => boolean` | Evalúa contra la sesión actual. Sin sesión devuelve `false`.                                                                                                   | `session-context.ts:17-18`, `session-provider.tsx:153-157`   |
| `applySession`  | `(session: AuthSession \| null) => void`                                            | Escribe la sesión en la caché sin ir al BFF.                                                                                                                   | `session-context.ts:19-20`, `session-provider.tsx:121-124`   |
| `client`        | `AuthClient`                                                                        | Cliente en uso (el de `client` o el creado por `baseUrl`).                                                                                                     | `session-context.ts:21`                                      |

### Ejemplo

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider } from '@konnectere/auth-web';
import type { ReactNode } from 'react';

const queryClient = new QueryClient();

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider
        baseUrl="/api/auth/v1"
        refetchInterval={5 * 60_000}
        refreshSkewMs={60_000}
        onLoggedOut={() => {
          window.location.assign('/auth/logged-out');
        }}
      >
        {children}
      </SessionProvider>
    </QueryClientProvider>
  );
}
```

---

## useSession

**Qué hace**: devuelve el `SessionState` del `SessionProvider` más cercano. Lanza si no hay provider. Fuente: `src/session/session-context.ts:26-30` (`throw new Error('useSession requiere <SessionProvider>')`, línea 28).

**Dónde**: shell y MFE, en componentes descendientes de `SessionProvider`. Los propios pages del módulo lo usan (`src/pages/profile-page.tsx:110`).

**Parámetros**: ninguno. **Retorno**: `SessionState` (tabla arriba).

### Ejemplo

```tsx
import { useSession } from '@konnectere/auth-web';

export function UserMenu() {
  const { status, session, logout, error } = useSession();

  if (status === 'loading') return <span>Cargando…</span>;
  if (status === 'anonymous') return <a href="/auth/login">Ingresar</a>;

  return (
    <div>
      <span>{session?.displayName ?? session?.username}</span>
      {error ? <span role="status">No pudimos leer la sesión</span> : null}
      <button type="button" onClick={() => void logout()}>
        Salir
      </button>
    </div>
  );
}
```

---

## usePermission

**Qué hace**: atajo reactivo sobre `hasPermission` del contexto. Fuente: `src/session/session-context.ts:33-38`.

**Dónde**: shell o MFE, para mostrar u ocultar controles.

**Parámetros**

| Nombre     | Tipo                                  | Default     | Descripción                                                                | Fuente                                               |
| ---------- | ------------------------------------- | ----------- | -------------------------------------------------------------------------- | ---------------------------------------------------- |
| `required` | `Permission \| readonly Permission[]` | (requerido) | Permiso(s) con formato `<modulo>:<recurso>.<accion>` o `platform:admin`.   | `session-context.ts:34`                              |
| `mode`     | `'any' \| 'all'`                      | `'any'`     | `any`: basta uno. `all`: deben estar todos. `platform:admin` concede todo. | `session-context.ts:35`; contrato `permissions.d.ts` |

**Retorno**: `boolean`. Anónimo o cargando: `false`.

### Ejemplo

```tsx
import { usePermission } from '@konnectere/auth-web';

export function ContactActions() {
  const canEdit = usePermission('crm:contacts.update');
  const canExport = usePermission(['crm:contacts.read', 'crm:deals.read'], 'all');

  return (
    <div>
      {canEdit ? <button type="button">Editar contacto</button> : null}
      {canExport ? <button type="button">Exportar</button> : null}
    </div>
  );
}
```

---

## RequireAuth

**Qué hace**: renderiza `children` sólo con sesión. Mientras carga muestra `fallback` (por defecto un `Spinner`). Si está anónima, redirige a `<loginPath>?returnTo=<ubicación actual>` con `replace`. Fuente: `src/session/guards.tsx:9-37`.

**Dónde**: shell (envuelve el layout privado) y MFE (las rutas privadas del módulo ya lo usan, `src/module.tsx:58-73`).

### Props (`RequireAuthProps`)

| Nombre      | Tipo        | Default            | Descripción                                                   | Fuente                              |
| ----------- | ----------- | ------------------ | ------------------------------------------------------------- | ----------------------------------- |
| `children`  | `ReactNode` | (requerido)        | Contenido protegido.                                          | `guards.tsx:10`                     |
| `fallback`  | `ReactNode` | `Spinner` centrado | Se muestra mientras `status === 'loading'`.                   | `guards.tsx:11-12`, `:24-28`        |
| `loginPath` | `string`    | `'/auth/login'`    | Ruta de login del host. Se concatena `?returnTo=` codificado. | `guards.tsx:13-14`, `:18`, `:33-34` |

El `returnTo` es `pathname + search + hash` de la ubicación actual (`guards.tsx:33`).

### Ejemplo

```tsx
import { RequireAuth } from '@konnectere/auth-web';
import { createBrowserRouter } from 'react-router';

function Dashboard() {
  return <h1>Panel</h1>;
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <RequireAuth loginPath="/auth/login" fallback={<p>Verificando sesión…</p>}>
        <Dashboard />
      </RequireAuth>
    ),
  },
]);
```

---

## RequirePermission

**Qué hace**: muestra `children` si la sesión cubre el permiso; si no, `forbidden` o un `ErrorState` "Acceso denegado". **No redirige**. Con `status === 'loading'` no renderiza nada (`null`). Fuente: `src/session/guards.tsx:39-65`.

**Dónde**: shell o MFE, dentro de un `RequireAuth` (o en una ruta ya protegida).

### Props (`RequirePermissionProps`)

| Nombre       | Tipo                                  | Default                                                            | Descripción                | Fuente                       |
| ------------ | ------------------------------------- | ------------------------------------------------------------------ | -------------------------- | ---------------------------- |
| `permission` | `Permission \| readonly Permission[]` | (requerido)                                                        | Permiso(s) exigidos.       | `guards.tsx:40`              |
| `mode`       | `'any' \| 'all'`                      | `'any'` (evaluador)                                                | Igual que `usePermission`. | `guards.tsx:41`, `:53`       |
| `children`   | `ReactNode`                           | (requerido)                                                        | Contenido permitido.       | `guards.tsx:42`              |
| `forbidden`  | `ReactNode`                           | `ErrorState` con `t.guard.forbiddenTitle` / `forbiddenDescription` | Qué mostrar sin permiso.   | `guards.tsx:43-44`, `:60-62` |

### Ejemplo

```tsx
import { RequirePermission } from '@konnectere/auth-web';

export function UsersAdminScreen() {
  return (
    <RequirePermission
      permission="admin:users.read"
      forbidden={<p>No tenés acceso a la administración de usuarios.</p>}
    >
      <h1>Usuarios</h1>
    </RequirePermission>
  );
}
```

---

## createSessionReader

**Qué hace**: implementa `SessionReader` del contrato (`@konnectere/contracts`) sobre la caché de `SessionProvider` (`queryClient` con la clave `sessionQueryKey`). Fuente: `src/session/session-reader.ts:7-29`.

**Dónde**: shell. Se crea en el bootstrap y se pasa en `ModuleContext.session` a `init` de cada módulo (`konnectere-shell/src/bootstrap.ts:47`).

**Parámetros**: `queryClient: QueryClient` (`session-reader.ts:7`).

**Retorno**: `SessionReader` con:

| Método      | Firma                          | Comportamiento                                                             | Fuente                    |
| ----------- | ------------------------------ | -------------------------------------------------------------------------- | ------------------------- |
| `current`   | `() => Session \| null`        | Lee la caché; `null` si no hay dato.                                       | `session-reader.ts:8-9`   |
| `can`       | `(required, mode?) => boolean` | `hasPermission` del contrato sobre la sesión cacheada; `false` sin sesión. | `session-reader.ts:13-16` |
| `subscribe` | `(listener) => () => void`     | Notifica sólo cuando cambia la sesión (`updated` o `removed` en la caché). | `session-reader.ts:17-27` |

### Ejemplo

```tsx
import { QueryClient } from '@tanstack/react-query';
import { authModule, createSessionReader } from '@konnectere/auth-web';
import { createEventBus, createFetchHttpClient } from '@konnectere/contracts';

const queryClient = new QueryClient();
const session = createSessionReader(queryClient);

export async function initAuthModule(): Promise<void> {
  await authModule.init?.({
    http: createFetchHttpClient({ moduleId: 'auth' }),
    env: {},
    events: createEventBus(),
    session,
  });
}

export function unsubscribeLogs(): () => void {
  return session.subscribe((next) => {
    console.info('sesión:', next?.username ?? 'anónima');
  });
}
```

---

## sessionQueryKey

**Qué es**: la clave de TanStack Query de la sesión: `['knx', 'auth', 'session']` (`src/session/keys.ts:1`). Útil para invalidar o leer la sesión desde fuera del provider.

**Dónde**: shell o MFE que necesite invalidar la sesión tras una acción externa.

### Ejemplo

```tsx
import { useQueryClient } from '@tanstack/react-query';
import { sessionQueryKey } from '@konnectere/auth-web';

export function useReloadSession(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: sessionQueryKey });
}
```

---

## createAuthClient

**Qué hace**: cliente tipado del BFF de autenticación. Fuente: `src/api/auth-client.ts:48-79`.

**Dónde**: normalmente no lo llama el host: `SessionProvider` lo crea. Úsenlo en el shell o un MFE cuando necesiten un cliente propio (por ejemplo, para un `baseUrl` distinto o para tests con `http` simulado).

### Opciones (`CreateAuthClientOptions`)

| Nombre    | Tipo         | Default                                         | Descripción                                               | Fuente                           |
| --------- | ------------ | ----------------------------------------------- | --------------------------------------------------------- | -------------------------------- |
| `baseUrl` | `string`     | `DEFAULT_AUTH_BASE_URL` (`/api/auth/v1`)        | Base del cliente. **Se ignora si se pasa `http`.**        | `auth-client.ts:33-35`, `:50`    |
| `http`    | `HttpClient` | `createFetchHttpClient({ baseUrl })` (contrato) | Cliente HTTP, por ejemplo `ctx.http` del `ModuleContext`. | `auth-client.ts:36-37`, `:49-50` |

### Endpoints que llama el cliente

Todas las rutas son relativas a `baseUrl`. Fuente: `src/api/auth-client.ts:55-77`.

| Método del cliente        | HTTP                                | Cuerpo / query                                           | Fuente                 |
| ------------------------- | ----------------------------------- | -------------------------------------------------------- | ---------------------- |
| `providers()`             | `GET /providers`                    | —; devuelve `providers` del cuerpo                       | `auth-client.ts:55-58` |
| `loginUrl(id, returnTo?)` | (no hace request; devuelve URL)     | `${base}/login/${encodeURIComponent(id)}` + `?returnTo=` | `auth-client.ts:59-62` |
| `loginLocal(input)`       | `POST /login/local`                 | `LocalLoginInput`                                        | `auth-client.ts:63`    |
| `forgotPassword(input)`   | `POST /password/forgot`             | `ForgotPasswordInput`; devuelve `void`                   | `auth-client.ts:64-66` |
| `resetPassword(input)`    | `POST /password/reset`              | `ResetPasswordInput`; devuelve `void`                    | `auth-client.ts:67-69` |
| `session()`               | `GET /session`                      | —; lanza `ProblemError` 401 si no hay sesión             | `auth-client.ts:70`    |
| `refresh()`               | `POST /refresh`                     | —                                                        | `auth-client.ts:71`    |
| `refreshPermissions()`    | `POST /session/permissions/refresh` | —                                                        | `auth-client.ts:72`    |
| `logout()`                | `POST /logout`                      | —; devuelve `LogoutResult`                               | `auth-client.ts:73`    |
| `loginEvents(query?)`     | `GET /me/login-events`              | query `limit`, `cursor` (ambos opcionales)               | `auth-client.ts:74-77` |

`baseUrl` (propiedad de solo lectura) es `http.baseUrl`. `loginUrl` quita las barras finales de la base (`auth-client.ts:40-45`).

Errores: los no-2xx los lanza el cliente HTTP del contrato como `ProblemError` (`@konnectere/contracts`, `dist/http.d.ts:6`).

### Ejemplo

```tsx
import { createAuthClient, DEFAULT_AUTH_BASE_URL, type AuthClient } from '@konnectere/auth-web';

export const authClient: AuthClient = createAuthClient({ baseUrl: '/api/auth/v1' });

export const defaultBase: string = DEFAULT_AUTH_BASE_URL;

/** Enlace de navegación completa para iniciar login OIDC (el BFF responde 302 al IdP). */
export function oidcLoginHref(providerId: string, returnTo: string): string {
  return authClient.loginUrl(providerId, returnTo);
}

export async function listProviderIds(): Promise<string[]> {
  const providers = await authClient.providers();
  return providers.map((p) => p.id);
}
```

---

## DEFAULT_AUTH_BASE_URL

**Qué es**: `'/api/auth/v1'` (`src/api/auth-client.ts:14`). Es la base por defecto de `createAuthClient` y de `SessionProvider` cuando no se pasa `baseUrl` ni `client`.

Ejemplo: ver `createAuthClient` arriba.

---

## AuthClient

**Qué es**: interfaz de `createAuthClient` (`src/api/auth-client.ts:16-31`). Métodos y tipos de retorno: ver la tabla de endpoints de `createAuthClient`. Propiedad `baseUrl: string` de solo lectura.

Ejemplo: ver `createAuthClient` arriba.

---

## authModule (named y default)

**Qué es**: manifest `KonnectereModule` del MFE de autenticación. Fuente: `src/module.tsx:20-82`. Named y default son el mismo objeto (`src/index.ts:1`).

**Dónde**: shell, en su registro de módulos (`konnectere-shell/src/auth/index.ts` lo reexporta). El shell lo carga como módulo build-time; con Module Federation se expone como `./module` (ver `vite.remote.config.ts`).

### Contenido del manifest

| Campo            | Valor                                                                                                   | Fuente                               |
| ---------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `id`             | `'auth'`                                                                                                | `module.tsx:21`                      |
| `displayName`    | `'Autenticación'`                                                                                       | `module.tsx:22`                      |
| `version`        | `__AUTH_WEB_VERSION__` (versión del paquete, inyectada en build)                                        | `module.tsx:23`, `vite.config.ts:20` |
| `basePath`       | `'/auth'` (`AUTH_BASE_PATH`)                                                                            | `module.tsx:24`, `lib/paths.ts:2`    |
| `navigation`     | Grupo "Mi cuenta" (`user`, orden 900) con hijos Perfil (`/auth/profile`) y Seguridad (`/auth/security`) | `module.tsx:25-49`                   |
| `routes.public`  | `login`, `forgot-password`, `reset-password`, `logged-out`                                              | `module.tsx:51-56`                   |
| `routes.private` | `profile`, `security`, ambas envueltas en `RequireAuth`                                                 | `module.tsx:57-74`                   |
| `init(ctx)`      | `setModuleHttp(ctx.http)` y `setLocale(ctx.i18n?.locale)`                                               | `module.tsx:76-79`                   |

Las rutas son relativas a `basePath`. Las etiquetas de navegación nacen en español y `init(ctx)` las recalcula con `ctx.i18n.locale`.

### Ejemplo

```tsx
import authModule from '@konnectere/auth-web';
import type { RouteObject } from 'react-router';

/** Rutas del módulo para montarlas bajo `authModule.basePath` en el router del host. */
export const authRoutes: RouteObject[] = [
  ...(authModule.routes.public ?? []),
  ...authModule.routes.private,
];

export const authBasePath: string = authModule.basePath;
export const authNavigation = authModule.navigation;
```

---

## I18nProvider

**Qué hace**: fija el catálogo de mensajes para el subárbol. Fuente: `src/i18n/i18n.tsx:21-23`.

**Dónde**: host, opcional. Sin provider, `useMessages()` usa el locale global que fija `init(ctx)` (`i18n.tsx:9-11`, `:26-28`).

| Prop       | Tipo        | Default     | Descripción                                                             | Fuente                  |
| ---------- | ----------- | ----------- | ----------------------------------------------------------------------- | ----------------------- |
| `locale`   | `string`    | (requerido) | Locale; `es-PY` cae en `es`, cualquier locale sin catálogo cae en `es`. | `i18n.tsx:21`, `:14-17` |
| `children` | `ReactNode` | (requerido) | Subárbol.                                                               | `i18n.tsx:21`           |

### Ejemplo

```tsx
import { I18nProvider } from '@konnectere/auth-web';
import type { ReactNode } from 'react';

export function AuthLocale({ locale, children }: { locale: string; children: ReactNode }) {
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}
```

---

## messagesFor

**Qué hace**: devuelve el catálogo `Messages` del locale: toma el subtag primario en minúsculas (`en-US` → `en`) y cae en `es` si no existe (`src/i18n/i18n.tsx:14-17`).

**Parámetros**: `locale: string`. **Retorno**: `Messages`.

### Ejemplo

```tsx
import { messagesFor } from '@konnectere/auth-web';

export const loginTitleEn: string = messagesFor('en-US').login.title; // 'Sign in'
export const loginTitleFr: string = messagesFor('fr').login.title; // cae en 'es'
```

---

## catalogs, en, es y Messages

**Qué son**:

- `es`: catálogo español, por defecto (`src/i18n/messages.ts:1-95`).
- `en`: catálogo inglés (`src/i18n/messages.ts:99-189`).
- `catalogs: Record<string, Messages>` = `{ es, en }` (`messages.ts:191`).
- `Messages`: `typeof es` (`messages.ts:97`). `en` está tipado como `Messages`.

Claves de primer nivel: `common`, `guard`, `login`, `forgot`, `reset`, `loggedOut`, `profile`, `security`, `nav`.

### Ejemplo

```tsx
import { catalogs, en, es, type Messages } from '@konnectere/auth-web';

export const available: string[] = Object.keys(catalogs);
export const spanish: Messages = es;
export const english: Messages = en;

export function forgotSubmitLabel(messages: Messages): string {
  return messages.forgot.submit;
}
```

---

## AUTH_BASE_PATH y authPaths

**Qué son** (`src/lib/paths.ts:2-11`):

- `AUTH_BASE_PATH = '/auth'`.
- `authPaths`: `login` (`/auth/login`), `forgotPassword`, `resetPassword`, `loggedOut`, `profile`, `security`.

Útiles para enlaces y redirecciones del host. Coinciden con `authModule.basePath`.

### Ejemplo

```tsx
import { authPaths } from '@konnectere/auth-web';
import { Link } from 'react-router';

export function AccountLinks() {
  return (
    <nav>
      <Link to={authPaths.profile}>Perfil</Link>
      <Link to={authPaths.security}>Seguridad</Link>
    </nav>
  );
}
```

---

## groupPermissionsByModule

**Qué hace**: agrupa permisos `<modulo>:<recurso>.<accion>` por módulo, con módulos ordenados alfabéticamente y permisos ordenados dentro de cada grupo (`src/lib/permissions.ts:4-17`).

**Parámetros**: `permissions: readonly Permission[]`. **Retorno**: `{ module: string; permissions: Permission[] }[]`.

### Ejemplo

```tsx
import { groupPermissionsByModule, useSession } from '@konnectere/auth-web';

export function PermissionSummary() {
  const { session } = useSession();
  const groups = groupPermissionsByModule(session?.permissions ?? []);
  return (
    <ul>
      {groups.map((group) => (
        <li key={group.module}>
          {group.module}: {group.permissions.length}
        </li>
      ))}
    </ul>
  );
}
```

---

## Tipos

Todos se exportan con `export type` desde `src/index.ts`. Definiciones: `src/api/types.ts` (salvo `SessionState`, `SessionStatus` y los props, en sus archivos).

| Tipo                      | Campos (resumen)                                                                                                                                                                                                        | Fuente                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `AuthSession`             | `Session` del contrato + `avatarUrl?: string`. `Session`: `userId`, `provider`, `authMethod` (`'oidc' \| 'local'`), `username`, `email?`, `displayName?`, `avatarUrl?`, `roles`, `permissions`, `expiresAt` (epoch ms). | `types.ts:3-4`; contrato `session.d.ts` |
| `AuthProvider`            | `id`, `type` (`'oidc' \| 'local'`), `displayName`, `icon?`, `flow` (`'redirect' \| 'credentials'`)                                                                                                                      | `types.ts:6-13`                         |
| `LocalLoginInput`         | `identifier`, `password`, `provider?`, `returnTo?`                                                                                                                                                                      | `types.ts:15-20`                        |
| `LocalLoginResult`        | `session: AuthSession`, `returnTo?`                                                                                                                                                                                     | `types.ts:22-25`                        |
| `ForgotPasswordInput`     | `identifier`, `provider?`                                                                                                                                                                                               | `types.ts:27-30`                        |
| `ResetPasswordInput`      | `token`, `password`, `provider?`                                                                                                                                                                                        | `types.ts:32-36`                        |
| `LogoutResult`            | `endSessionUrl: string \| null`                                                                                                                                                                                         | `types.ts:38-40`                        |
| `LoginEvent`              | `id`, `type`, `createdAt` (string ISO); `provider`, `method`, `ip`, `userAgent`: `string \| null`                                                                                                                       | `types.ts:42-50`                        |
| `LoginEventsPage`         | `items: LoginEvent[]`, `nextCursor: string \| null`                                                                                                                                                                     | `types.ts:52-55`                        |
| `LoginEventsQuery`        | `limit?`, `cursor?`                                                                                                                                                                                                     | `types.ts:57-60`                        |
| `SessionStatus`           | `'loading' \| 'authenticated' \| 'anonymous' \| 'error'`                                                                                                                                                                | `session-context.ts:6`                  |
| `SessionState`            | Ver la tabla de `useSession`                                                                                                                                                                                            | `session-context.ts:8-22`               |
| `SessionProviderProps`    | Ver la tabla de `SessionProvider`                                                                                                                                                                                       | `session-provider.tsx:10-25`            |
| `RequireAuthProps`        | Ver `RequireAuth`                                                                                                                                                                                                       | `guards.tsx:9-15`                       |
| `RequirePermissionProps`  | Ver `RequirePermission`                                                                                                                                                                                                 | `guards.tsx:39-45`                      |
| `CreateAuthClientOptions` | Ver `createAuthClient`                                                                                                                                                                                                  | `auth-client.ts:33-38`                  |
| `AuthClient`              | Ver `createAuthClient`                                                                                                                                                                                                  | `auth-client.ts:16-31`                  |
| `Messages`                | `typeof es`                                                                                                                                                                                                             | `i18n/messages.ts:97`                   |

### Ejemplo

```tsx
import type { AuthProvider, LocalLoginInput, SessionStatus } from '@konnectere/auth-web';

export function providerLabel(provider: AuthProvider, status: SessionStatus): string {
  return `${provider.displayName} (${provider.flow}): ${status}`;
}

export function buildLoginInput(identifier: string, password: string): LocalLoginInput {
  return { identifier, password };
}
```

---

## Componentes de página (no exportados)

`LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `LoggedOutPage`, `ProfilePage`, `SecurityPage`, `AuthLayout` y `FormAlert` **no están en `src/index.ts`**. Sólo se usan a través del manifest `authModule`. Si el host quiere otra pantalla de perfil, debe construirla con `useSession()` (ver [implementacion.md](./implementacion.md#caso-de-uso-pantalla-de-perfil-propia)).

Fuentes: `src/pages/login-page.tsx:166`, `forgot-password-page.tsx:22`, `reset-password-page.tsx:150`, `logged-out-page.tsx:7`, `profile-page.tsx:108`, `security-page.tsx:12`.

## Helpers internos (no exportados)

No están en `src/index.ts` y el `exports` del paquete no permite importarlos por ruta profunda. No los usen desde el host:

| Helper                                                                    | Qué hace                                                                              | Fuente                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------- |
| `safeReturnTo(value, fallback = '/')`                                     | Acepta rutas relativas (`/x`) o URLs del mismo origen. Otra cosa cae en `fallback`.   | `src/lib/return-to.ts:5-15`      |
| `problemStatus(error)`                                                    | `error.status` si es `ProblemError`; si no, `undefined`.                              | `src/lib/problem.ts:3-5`         |
| `fieldErrorsFromProblem(error, field)`                                    | Extrae `errors` (por campo) de un problem+json; si no hay, asigna `detail` a `field`. | `src/lib/problem.ts:11-29`       |
| `setModuleHttp`, `getDefaultAuthClient`                                   | Guardan `ctx.http` y devuelven un cliente con él. Sólo los usa `module.test.tsx`.     | `src/api/default-client.ts:8-17` |
| `setLocale`, `DEFAULT_LOCALE`, `useMessages`, `currentLocaleTag`          | Locale global y hooks internos.                                                       | `src/i18n/i18n.tsx`              |
| `sessionQueryKey` (exportada), `providersQueryKey`, `loginEventsQueryKey` | Las dos últimas son internas.                                                         | `src/session/keys.ts:1-3`        |

---

## Limitaciones conocidas

1. **Etiquetas de navegación (resuelto).** `navigation` nace en español y `init(ctx)` la recalcula con `ctx.i18n.locale`, así que "Mi cuenta", "Perfil" y "Seguridad" siguen el locale del host. Un host que lea `authModule.navigation` antes de ejecutar `init` ve las etiquetas en español.
2. **`ctx.http` no lo usa la sesión.** `init` guarda `ctx.http` sólo para `getDefaultAuthClient()` (`default-client.ts`), y ese getter no lo llama código de producción (sólo `module.test.tsx`). `SessionProvider` y las páginas usan el cliente de `client` o de `baseUrl` (por defecto `/api/auth/v1`). Si el host pasa otro `baseUrl` en `ctx.http`, la sesión y las páginas **no** lo heredan. Hay que configurar `baseUrl` (o `client`) en `SessionProvider` explícitamente.
3. **Error de servidor en la carga inicial (resuelto).** Si `GET /session` falla con algo distinto de 401 y no hay sesión previa, `status` es `'error'` (no `anonymous`) y `error` tiene el valor. `RequireAuth` no redirige: muestra un `ErrorState` con reintento (`refresh()`) o `errorFallback`. Si ya había sesión en caché, un refetch fallido la conserva.
4. **`refresh()` no renueva el token.** Es una re-lectura de `GET /session` (el BFF desliza el vencimiento al leerla), no `POST /refresh`; el nombre se mantiene por compatibilidad y el JSDoc lo aclara. La renovación explícita está en `client.refresh()` y la hace el timer interno antes de `expiresAt`.
5. **`logout` puede rechazar.** Un error no-401 de `POST /logout` se propaga (`session-provider.tsx:142-144`). No hay mensaje de error en el contexto para ese caso; el llamador debe capturarlo.
6. **Configuración fija.** `staleTime` (30 s) y la política de reintentos (`retry`, un reintento para errores no-401) no son props (`session-provider.tsx:112`, `:115`).
7. **`returnTo` sin validar en las URLs del BFF.** `loginUrl` y `loginLocal` envían `returnTo` tal cual. La normalización (`safeReturnTo`) se aplica sólo al navegar dentro de la app (`login-page.tsx:69`, `:171`). La validación del destino del lado del servidor no está en este repo.
8. **`forgotPassword` no envía `provider`.** `ForgotPasswordInput` lo admite, pero `ForgotPasswordPage` sólo envía `identifier`. Verificado contra auth-bff: `provider` es opcional en `POST /password/forgot` y, sin él, usa el primer proveedor local registrado. Con un único proveedor local no hay diferencia; con varios, el reset iría al primero.
9. **Callback OIDC fuera de este repo.** El redirect a `/api/auth/v1/login/<id>` y el regreso al cliente los implementa el BFF. Este repo sólo lee `returnTo` (ya normalizado) y el parámetro `error` de la URL de login (`login-page.tsx:184`). El formato exacto de `error` y el flujo de callback no se documentan aquí.
10. **Sin tipos para `LoginPage` props.** Los componentes de página no son públicos; no hay API estable para ellos.
11. **`build:remote` no entra en el paquete npm.** `package.json` sólo publica `dist` (`package.json:22-26`). El build de Module Federation (`dist-remote/`) no se distribuye; ver [implementacion.md](./implementacion.md#module-federation-opcional).
12. **Versión en el shell.** El shell declara `@josepanz/konnectere-auth-web@1.0.4-beta.1` (`konnectere-shell/package.json:40`), no `1.0.4`. Verifiquen qué versión usan antes de contar con un comportamiento.
