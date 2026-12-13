# Troubleshooting

Errores y estados que el código de `konnectere-auth-web` (versión `1.1.0`) lanza, maneja o muestra. Cada entrada indica el mensaje o la condición exacta, la causa más probable según el código y la solución. Los textos de UI son los del catálogo `es` del namespace `auth` (`src/i18n/messages.ts`).

Lo que no aparece aquí no lo emite este paquete: por ejemplo, errores de instalación de npm/pnpm o errores de build de Vite no tienen un mensaje propio del código.

Búsqueda usada para el inventario: `grep -rn "throw new Error\|problem\|catch" src/` (y `ProblemError` en `src/`).

## Errores lanzados

### `useSession requiere <SessionProvider>`

- **Condición**: `useSession()` (o `usePermission()`, que lo usa) se llama fuera de un `SessionProvider`. Lanza `Error` (`src/session/session-context.ts:28`).
- **Causa habitual**: el componente está fuera del árbol de `SessionProvider`, o el módulo y el host tienen **dos copias** del paquete (en Module Federation, `@konnectere/auth-web` no es singleton). Ver `konnectere-shell/e2e/remote-fixture/module.tsx:6`.
- **Solución**: montar `SessionProvider` en la raíz del host, dentro de `QueryClientProvider`. Si el módulo viene como remote, declarar `@konnectere/auth-web` como `singleton` en la configuración de federación (`vite.remote.config.ts:21-29`).

### `ProblemError` (no-2xx del BFF)

- **Condición**: el cliente HTTP del contrato lanza `ProblemError` ante cualquier respuesta no 2xx (`@konnectere/contracts`, `dist/http.d.ts:6`). Se expone con `status` y `problem` (`dist/problem.d.ts`).
- **Dónde lo maneja el paquete**: se traduce según el caso, ver las entradas siguientes. `problemStatus` y `fieldErrorsFromProblem` (`src/lib/problem.ts`) son helpers internos.

### Errores no-401 en `logout()`

- **Condición**: `POST /logout` responde con un error distinto de 401. `logout()` lo relanza (`src/session/session-provider.tsx:142-144`).
- **Síntoma**: la promesa de `logout()` rechaza; la sesión sigue en caché (no hay `applySession(null)`).
- **Solución**: capturar el error en el llamador y mostrar un mensaje propio. El paquete no tiene texto para este caso. Ejemplo en [implementacion.md](./implementacion.md#caso-de-uso-logout).

## Estados de sesión

### El usuario ve "No pudimos verificar tu sesión" (error no-401)

- **Condición**: `GET /session` falla con un error que no es 401 (5xx, red, `TypeError`) y no hay sesión previa. `status` queda en `'error'` y `error` tiene el valor (tras un reintento).
- **Síntoma**: `RequireAuth` no redirige; muestra un error con botón "Reintentar" (o el `errorFallback` del host). Al recuperarse el BFF, reintentar (o el refetch por foco/intervalo) vuelve a `authenticated`.
- **Causa**: BFF caído, proxy mal configurado (en dev, `/api/auth` sin destino), o red.
- **Solución**: restablecer el BFF; el host puede pasar `errorFallback` o leer `status === 'error'` en `useSession()`.

### `GET /session` con 401: "no hay sesión"

- **Condición**: 401 de `GET /session`. Es estado normal, no un error: `status` pasa a `anonymous` y `error` queda `null` (`session-provider.tsx:29-41`).
- **Síntoma**: redirección a login en rutas protegidas.
- **Causa**: sin sesión o sesión vencida.
- **Solución**: no requiere acción en el host. Si el usuario debería estar logueado, revisar el BFF y las cookies de la sesión.

### Renovación fallida: sesión pasa a anónima

- **Condición**: `POST /refresh` responde 401 (`session-provider.tsx:70-72`). La sesión pasa a `null`.
- **Causa**: la sesión expiró en el BFF.
- **Solución**: el flujo de login normal. Un error de red en la renovación no cierra la sesión: se re-lee con `GET /session` (`:72`).

### "Botones ocultos" aunque el usuario tiene el permiso

- **Condición**: `usePermission` o `RequirePermission` devuelven `false`. Sin sesión, `hasPermission` devuelve siempre `false` (`session-provider.tsx:153-157`). Durante `loading`, `RequirePermission` no renderiza nada (`guards.tsx:56`).
- **Causas posibles**:
  1. La sesión aún carga (`status === 'loading'`).
  2. El string no tiene el formato `<modulo>:<recurso>.<accion>` o no coincide. El tipo `Permission` (contrato) lo exige en compilación.
  3. Se usó `mode: 'all'` con varios permisos y falta alguno. El valor por defecto es `'any'` (`session-context.ts:35`).
  4. `platform:admin` concede todo; si el usuario no lo tiene, no aplica.
- **Solución**: revisar `session.permissions` en `useSession()` o en `ProfilePage`. Usar `refreshPermissions` si los permisos cambiaron en el BFF (`profile-page.tsx:115-126`).

## Login (`/auth/login`)

### "No pudimos cargar los métodos de inicio de sesión." (`login.providersError`)

- **Condición**: `GET /providers` falla. Se muestra con botón **"Reintentar"** (`common.retry`) (`login-page.tsx:128-136`).
- **Causa**: BFF o proxy caído.
- **Solución**: reintentar. Verificar la base URL del `SessionProvider`.

### "No hay métodos de inicio de sesión disponibles." (`login.noProviders`)

- **Condición**: `GET /providers` responde OK con lista vacía (`login-page.tsx:138-140`).
- **Causa**: el BFF no tiene proveedores habilitados.
- **Solución**: configurar al menos un proveedor en el BFF.

### "No pudimos iniciar sesión con ese proveedor. Intentá de nuevo." (`login.providerError`)

- **Condición**: la URL de `/auth/login` contiene el parámetro `error` (cualquier valor), `params.has('error')` (`login-page.tsx:184`, `:190`).
- **Causa**: falló el callback OIDC. El paquete sólo ve el parámetro; el origen lo produce el BFF (fuera de este repo).
- **Solución**: revisar el log del BFF y la configuración del IdP.

### "Usuario o contraseña incorrectos." (`login.invalidCredentials`)

- **Condición**: `POST /login/local` responde 401 (`login-page.tsx:33-35`, `:71-74`).
- **Efecto**: se limpia el campo contraseña, el foco va al alert (`role="alert"`, `aria-live="assertive"`). Verificado por `login-page.test.tsx:62`.
- **Solución**: el usuario reintenta.

### "Revisá los datos ingresados." (`login.invalidInput`)

- **Condición**: `POST /login/local` responde 400 (`login-page.tsx:35`).
- **Solución**: revisar el payload (`identifier`, `password`, `provider`, `returnTo`) y el BFF.

### "No pudimos completar la operación. Intentá de nuevo." (`common.unexpectedError`)

- **Condición**: en login local, cualquier error que no sea 400 ni 401 (`login-page.tsx:36`); en recuperación de contraseña, cualquier error (`forgot-password-page.tsx:39-40`); en reset, un código distinto de 401 y de 400/422 sin errores aplicables (`reset-password-page.tsx:104-105`).
- **Solución**: revisar el BFF y los logs. El mensaje no da detalle por diseño.

### "Este campo es obligatorio." (`login.required`)

- **Condición**: validación local (zod) de `identifier` o `password` vacíos (`login-page.tsx:49-52`).
- **Solución**: el usuario completa el campo.

## Recuperar y resetear contraseña

### "Si la cuenta existe, te enviamos un correo con las instrucciones." (`forgot.sent`)

- **Condición**: `POST /password/forgot` terminó sin error. Es respuesta neutra: no indica si la cuenta existe (`forgot-password-page.tsx:37-38`).
- **Solución**: no es un error. Si el correo no llega, revisar el BFF.

### "El enlace no es válido. Pedí uno nuevo." (`reset.missingToken`)

- **Condición**: `/auth/reset-password` sin `?token=` (`reset-password-page.tsx:47-51`, `:153`).
- **Solución**: enlace "Pedir un enlace nuevo" hacia `/auth/forgot-password`.

### "El enlace es inválido o venció. Pedí uno nuevo." (`reset.invalidToken`)

- **Condición**: `POST /password/reset` responde 401 (`reset-password-page.tsx:43-45`, `:104-105`). Verificado por `password-pages.test.tsx` ("401 informa enlace inválido").
- **Solución**: pedir un enlace nuevo.

### Error por campo con el texto que envía el servidor

- **Condición**: `POST /password/reset` responde 422 o 400 con un problem+json. Si trae `errors` (objeto `campo → mensaje | mensaje[]`), cada campo se marca. Si no trae `errors` pero sí `detail`, el texto va al campo `password` (`src/lib/problem.ts:11-29`). El campo `confirm` sólo recibe errores que el servidor marque con ese nombre (`reset-password-page.tsx:32-41`).
- **Efecto**: el foco va al primer campo con error (`reset-password-page.tsx:39`). Verificado por `password-pages.test.tsx` ("422 mapea el error al campo contraseña").
- **Si no hay `errors` ni `detail`**: se muestra el mensaje genérico `common.unexpectedError` (`reset-password-page.tsx:105`).

### "Las contraseñas no coinciden." (`reset.mismatch`)

- **Condición**: validación local (zod) de `password` distinto de `confirm` (`reset-password-page.tsx:84-89`).

## Pantallas privadas

### "Acceso denegado" / "No tenés permisos para ver esta sección." (`guard.forbiddenTitle` / `forbiddenDescription`)

- **Condición**: `RequirePermission` sin permiso y sin prop `forbidden` (`guards.tsx:58-62`).
- **Solución**: asignar el permiso al usuario en el BFF, o pasar `forbidden` propio.

### "No pudimos actualizar los permisos." (`profile.refreshError`)

- **Condición**: `POST /session/permissions/refresh` falla. Verificado por `private-pages.test.tsx` ("informa si falla el refresco") (`profile-page.tsx:121-122`).
- **Solución**: reintentar; si persiste, revisar el BFF.

### "No pudimos cargar la actividad." (`security.loadError`)

- **Condición**: `GET /me/login-events` falla (`security-page.tsx:63`). La tabla muestra botón de reintento.
- **Solución**: reintentar; revisar el BFF.

### "Sin actividad registrada" (`security.empty`)

- **Condición**: la lista de eventos está vacía (`security-page.tsx:65`). No es error.

## Redirecciones y navegación

### Después del login aterriza en "/" en vez de la ruta pedida

- **Condición**: `returnTo` se descarta y se usa `/`. Reglas de `safeReturnTo` (`src/lib/return-to.ts:5-15`): sólo rutas relativas que empiecen con `/` (sin `//` ni `/\`) o URLs del mismo origen. Otros orígenes, `javascript:` y URLs inválidas caen en el fallback. Verificado en `lib.test.ts:12-18`.
- **Causa**: `returnTo` absoluto de otro dominio, protocol-relative (`//host`) o inválido.
- **Solución**: pasar rutas relativas (`/crm/contacts`) en `returnTo`.

### Menú "Mi cuenta" en español aunque el locale sea `en`

- **Condición**: el host lee `authModule.navigation` antes de ejecutar `init(ctx)`, o `ctx.i18n` no trae `locale`. `init` recalcula las etiquetas con `ctx.i18n.locale`; hasta entonces (o sin locale) salen en español.
- **Solución**: leer `navigation` después de `init` (el shell ya lo hace) y pasar `i18n.locale` en el contexto.

### Locale sin catálogo o clave sin traducir

- **Condición**: el idioma activo no tiene catálogo `auth` (por ejemplo `fr`) o falta una clave. `useT` cae en el idioma de respaldo (`es`) y, si la clave tampoco existe, muestra la clave; en desarrollo emite `console.warn`.
- **Solución**: sumar el idioma en `defineMessages('auth', ...)` (`src/i18n/messages.ts`) o aceptar el fallback. Para renombrar un texto sin recompilar, usar overrides del `I18nProvider`.

### Los textos de auth no cambian de idioma

- **Condición**: el host no monta `I18nProvider` de `@konnectere/ui` (sin provider todo sale en `es`), o monta otra copia del paquete.
- **Solución**: montar un único `I18nProvider` en la raíz (el shell lo hace; en standalone, `dev/main.tsx`).

### Peticiones a otra base URL que la del host

- **Condición**: el host pasa `ctx.http` con un `baseUrl`, pero no pasa `baseUrl` ni `client` a `SessionProvider`. `SessionProvider` y las páginas siguen usando `/api/auth/v1` (`src/session/session-provider.tsx:104-107`, `src/api/auth-client.ts:14`). `getDefaultAuthClient()` (que sí usaría `ctx.http`) no lo llama código de producción.
- **Solución**: pasar `baseUrl` (o `client`) explícitamente a `SessionProvider`. Limitación 2 en [referencia.md](./referencia.md#limitaciones-conocidas).

### `pnpm dev` sin BFF

- **Condición**: la app `dev/` reenvía `/api/auth` al BFF en `AUTH_BFF_URL` (por defecto `http://localhost:3001`, `vite.dev.config.ts:6`, `:15`). Si el BFF no corre, las peticiones fallan.
- **Causa**: el proxy de Vite no encuentra el BFF. El error lo emite Vite, no este paquete.
- **Solución**: levantar el BFF (`konnectere-auth-bff`) o apuntar `AUTH_BFF_URL` a su URL. En el BFF, el origen `http://localhost:5173` debe estar en la allowlist de `returnTo` (`README.md`, sección "Desarrollo standalone").

## Lo que el paquete no maneja

- No hay mensaje para errores de red en `logout()` (ver arriba).
- No hay reintentos configurables. Solo uno, para errores no-401 (`session-provider.tsx:112`).
- No hay traducción de los mensajes del servidor. Sólo se usan `errors` y `detail` de problem+json en reset.
