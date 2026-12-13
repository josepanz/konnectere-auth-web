# Flujo de sesión

Describe sólo lo que implementa el código de `konnectere-auth-web` (versión `1.0.4`). Los detalles del BFF (redirect al IdP, cookies, CSRF del lado servidor) no están en este repo. Donde el código depende del BFF, se indica.

Fuentes principales: `src/session/session-provider.tsx`, `src/session/guards.tsx`, `src/session/session-context.ts`, `src/api/auth-client.ts`, `src/pages/login-page.tsx`, `src/pages/reset-password-page.tsx`, `src/pages/forgot-password-page.tsx`, `src/pages/profile-page.tsx`.

## Piezas

- **Caché de sesión**: una consulta de TanStack Query con clave `['knx', 'auth', 'session']` (`src/session/keys.ts:1`). `staleTime` 30 s, un reintento para errores no-401 (`session-provider.tsx:109-116`).
- **Estado expuesto**: `status` (`loading` | `authenticated` | `anonymous` | `error`), `session`, `error`, `refresh`, `logout`, `hasPermission`, `applySession`, `client` (`session-context.ts:8-22`).
- **401 = anónimo**: un `ProblemError` con status 401 se convierte en `null` y no es error (`session-provider.tsx:29-41`).

```mermaid
stateDiagram-v2
    [*] --> loading: SessionProvider monta
    loading --> authenticated: GET /session 200
    loading --> anonymous: GET /session 401
    loading --> error: error no-401 (error queda en state.error)
    error --> authenticated: refresh() / re-lectura 200
    error --> anonymous: re-lectura 401
    authenticated --> anonymous: applySession(null) / logout / expiración / 401 al re-leer
    anonymous --> authenticated: login local / applySession(session) / re-lectura 200
```

## Lectura inicial y refetch

```mermaid
sequenceDiagram
    participant H as Host (SessionProvider)
    participant Q as Caché TanStack Query
    participant B as BFF /api/auth/v1
    H->>Q: useQuery ['knx','auth','session']
    Q->>B: GET /session
    alt 200
        B-->>Q: AuthSession
        Q-->>H: status = authenticated
    else 401
        B-->>Q: problem+json 401
        Q-->>H: session = null, status = anonymous
    else otro error
        B-->>Q: error (un reintento)
        Q-->>H: status = error, error = ProblemError o TypeError (RequireAuth no redirige)
    end
    Note over H,B: Luego, cada refetchInterval (5 min por defecto),<br/>al recuperar el foco (refetchOnWindowFocus) y en refresh()
```

Fuentes: `session-provider.tsx:109-119` (consulta y estado), `:97-98` (intervalo y foco), `:128-136` (`refresh` = `fetchQuery` con `staleTime: 0`).

## Login OIDC (redirect)

El botón de la pantalla de login es un enlace de navegación completa. El BFF inicia el flujo con el IdP.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant L as /auth/login (LoginPage)
    participant B as BFF /api/auth/v1
    participant I as IdP (ej. Keycloak)
    U->>L: abre /auth/login?returnTo=...
    L->>B: GET /providers
    B-->>L: providers (flow: redirect / credentials)
    U->>L: click "Continuar con <proveedor>"
    L->>B: navegación a /login/{id}?returnTo=... (client.loginUrl)
    B->>I: redirect (302) al IdP
    I-->>B: callback (lo maneja el BFF, fuera de este repo)
    B-->>U: redirige al destino; si falla, /auth/login con parámetro error (lo que espera el código; el BFF no está en este repo)
    Note over L: Si hay error en la URL, muestra providerError
    Note over U,L: Al volver con sesión, status = authenticated y RequireAuth o LoginPage navegan a returnTo
```

Fuentes: `login-page.tsx:153-161` (botones `<a href>`), `:184-190` (error en la URL), `:182` (redirección si ya hay sesión), `auth-client.ts:59-62` (URL).

## Login local (credenciales)

```mermaid
sequenceDiagram
    actor U as Usuario
    participant L as LocalLoginForm
    participant S as SessionProvider (caché)
    participant B as BFF
    U->>L: envía identifier + password
    L->>B: POST /login/local {identifier, password, provider, returnTo}
    alt 200
        B-->>L: {session, returnTo?}
        L->>S: applySession(result.session)
        L->>L: navigate(safeReturnTo(result.returnTo ?? returnTo), replace)
    else 401
        B-->>L: problem 401
        L->>L: resetField(password), mensaje invalidCredentials
    else 400
        B-->>L: problem 400
        L->>L: resetField(password), mensaje invalidInput
    else otro
        L->>L: resetField(password), mensaje unexpectedError
    end
```

Fuentes: `login-page.tsx:59-75`, `:33-37` (mapeo de códigos). `safeReturnTo` está en `src/lib/return-to.ts:5-15`.

## Guard de ruta (RequireAuth)

```mermaid
flowchart TD
    A[Entra a ruta protegida] --> B{status}
    B -- loading --> C[Muestra fallback / Spinner]
    B -- anonymous --> D["Navigate a loginPath?returnTo=pathname+search+hash (replace)"]
    B -- authenticated --> E[Renderiza children]
    D --> F[LoginPage]
    F --> G{Sesión activa}
    G -- sí --> H["Navigate a safeReturnTo(returnTo)"]
```

Fuentes: `guards.tsx:18-37`, `login-page.tsx:182`. `RequirePermission` (`guards.tsx:48-65`) no redirige: si `status` es `loading` no renderiza nada, y sin permiso muestra `forbidden` o un 403.

## Renovación proactiva y expiración

El efecto `useProactiveRefresh` programa dos timers por cada `expiresAt` (`session-provider.tsx:56-86`):

```mermaid
sequenceDiagram
    participant P as SessionProvider (timers)
    participant B as BFF
    participant Q as Caché
    Note over P: expiresAt - refreshSkewMs (60 s antes)
    P->>B: POST /refresh
    alt 200
        B-->>P: AuthSession nueva (otro expiresAt)
        P->>Q: applySession(nueva) y se reprograman los timers
    else 401
        B-->>P: problem 401
        P->>Q: applySession(null), status = anonymous
    else error de red u otro
        P->>Q: invalidateQueries (GET /session)
    end
    Note over P: Al llegar a expiresAt, invalidateQueries (GET /session)
    P->>B: GET /session
    alt 401
        B-->>P: problem 401
        P->>Q: session = null, status = anonymous
    end
```

Reglas del código:

- Si la renovación devuelve la misma `expiresAt`, el efecto no se reprograma y no hay bucle. La re-lectura al expirar decide (`session-provider.tsx:52-55`; prueba en `session.test.tsx:180`).
- `refreshSkewMs = 0` desactiva la renovación; el timer de expiración sigue activo (`session-provider.tsx:64`).
- `MAX_TIMER_MS` (2^31-1 ms) limita los timers de `setTimeout` (`session-provider.tsx:27`, `:65`).

## Logout

```mermaid
flowchart TD
    A["logout()"] --> B["POST /logout"]
    B --> C{resultado}
    C -- 200 con endSessionUrl --> D["redirect(endSessionUrl) (por defecto window.location.assign)"]
    C -- 200 con endSessionUrl null --> E[sin redirect]
    C -- 401 --> E
    C -- otro error --> F["se propaga el error al llamador (promise rechazada)"]
    D --> G["applySession(null)"]
    E --> G
    G --> H["removeQueries de todo lo que no es la clave de sesión"]
    H --> I{¿hubo endSessionUrl?}
    I -- no --> J["onLoggedOut() si se pasó"]
    I -- sí --> K[fin: el IdP completa la navegación]
```

Fuentes: `session-provider.tsx:138-151`. Con `endSessionUrl`, el redirect va primero "para que el redirect de RequireAuth no compita con él" (comentario en `:146`).

## Cambio o refresco de permisos

`ProfilePage` llama `client.refreshPermissions()` (`POST /session/permissions/refresh`) y aplica la respuesta con `applySession` (`profile-page.tsx:115-126`). Un error muestra `refreshError`. El cambio se refleja en `hasPermission`, `usePermission` y `RequirePermission` porque todos leen la misma sesión.

## Recuperación y reset de contraseña

```mermaid
sequenceDiagram
    actor U as Usuario
    participant F as /auth/forgot-password
    participant R as /auth/reset-password?token=
    participant B as BFF
    U->>F: envía identifier
    F->>B: POST /password/forgot {identifier}
    B-->>F: cualquier respuesta 2xx
    F-->>U: "Si la cuenta existe, te enviamos un correo" (respuesta neutra)
    Note over U,R: El correo trae un enlace con ?token=... (lo genera el BFF)
    U->>R: abre el enlace
    alt sin token en la URL
        R-->>U: "El enlace no es válido" + enlace a forgot-password
    else con token
        U->>R: nueva contraseña + confirmación (validación local: coincidencia)
        R->>B: POST /password/reset {token, password}
        alt 204 o 2xx
            R->>U: navigate /auth/login?reset=1 (aviso de éxito)
        else 401
            R-->>U: "El enlace es inválido o venció"
        else 422 o 400
            R-->>U: error por campo (errors de problem+json, o detail en el campo password)
        end
    end
```

Fuentes: `forgot-password-page.tsx:34-42`, `reset-password-page.tsx:96-107`, `:43-45` (mapeo), `:32-41` (errores por campo), `login-page.tsx:185` (aviso `reset=1`).

## Eventos de sesión para otros módulos

El paquete no emite eventos. El shell publica `session:changed` cuando `status` deja de ser `loading` (`konnectere-shell/src/main.tsx:15-24`), y expone `createSessionReader` a los módulos (`konnectere-shell/src/bootstrap.ts:47`). `createSessionReader().subscribe` notifica cuando la caché de sesión cambia (`src/session/session-reader.ts:17-27`).

## Caché de otras consultas

Al hacer logout, `removeQueries` borra todas las consultas que no sean de `['knx','auth','session']` (`session-provider.tsx:149`). Las consultas de login events y de proveedores se pierden en ese paso.
