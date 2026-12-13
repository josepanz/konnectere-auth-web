# Arquitectura de konnectere-auth-web

## Capas

```
src/
  api/        auth-client.ts (cliente tipado del BFF sobre HttpClient), default-client.ts (http de init), types.ts
  session/    session-provider.tsx (TanStack Query, refresh proactivo), session-context.ts (useSession/usePermission),
              guards.tsx (RequireAuth/RequirePermission), session-reader.ts (SessionReader del contrato), keys.ts
  pages/      login, forgot-password, reset-password, logged-out, profile, security
  i18n/       namespace `auth` (es/en, defineMessages de ui), useAuthT, authText
  lib/        return-to (saneo), problem (errores de campo), permissions (agrupación), paths
  module.tsx  manifest KonnectereModule (defineModule)
dev/          host de desarrollo (no se publica)
```

## Decisiones

- **Una sola fuente de verdad de la sesión**: la caché de TanStack Query (`['knx','auth','session']`). El
  `SessionProvider`, las páginas y el `SessionReader` del contrato leen/escriben esa clave; así el shell comparte la
  misma sesión con los demás módulos sin estado duplicado.
- **401 = anónimo, no error**: la consulta devuelve `null`; los errores reales (red, 5xx) se exponen en `error`
  y no derriban la sesión previa.
- **Refresh proactivo sin bucles**: por cada `expiresAt` se programan dos timers (renovar `refreshSkewMs` antes y
  re-leer al expirar). Si la renovación extiende la sesión, el efecto se reprograma; si no, no se repite.
- **Cliente HTTP inyectable**: `createAuthClient({ http })` acepta el `HttpClient` del `ModuleContext` (cookies, CSRF
  y `X-Request-Id` ya resueltos por `createFetchHttpClient`). `init(ctx)` lo guarda para el resto de llamadas.
- **Seguridad en el cliente**: sólo se redirige a `returnTo` relativo o del mismo origen; los errores de login son
  genéricos (no revelan si el usuario existe); el login OIDC es navegación completa (`<a href>`), nunca un token en JS.
- **Rutas relativas a `basePath`**: el shell anida las rutas bajo `/auth`. Las URLs internas usan `authPaths`.
- **Build**: Vite library mode, ESM con `preserveModules`, dependencias externas, `.d.ts` con `tsc` 7. La versión del
  manifest se inyecta con `define` desde `package.json`; el release reconstruye `dist` tras fijar la versión.
- **Module Federation opcional**: `vite.remote.config.ts` expone `./module` con singletons compartidos. No afecta
  al build de librería.
