# Guía de `@konnectere/konnectere-auth-web`

Documentación técnica del micro frontend de autenticación y runtime de sesión del ecosistema konnectere.

- **Paquete**: `@konnectere/konnectere-auth-web`
- **Versión documentada**: `1.1.0` (campo `version` de `package.json`)
- **Módulo**: `id: 'auth'`, `basePath: '/auth'`
- **Import en los consumidores**: `@konnectere/auth-web` (alias, ver [implementacion.md](./implementacion.md#2-instalar-con-alias-de-importación))

## Contenido

| Archivo                                    | Para qué sirve                                                                                                                     |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| [README.md](./README.md)                   | Este índice: qué hay en cada archivo y cómo se verificaron los ejemplos.                                                           |
| [referencia.md](./referencia.md)           | Cada export público: props, opciones, valores del contexto, endpoints del cliente, tipos, ejemplos y limitaciones.                 |
| [implementacion.md](./implementacion.md)   | Paso a paso desde cero: registro privado, alias de instalación, `SessionProvider`, rutas, login, casos de uso y Module Federation. |
| [session-flow.md](./session-flow.md)       | Flujo de sesión con diagramas: lectura, login OIDC y local, guards, renovación, logout y reset de contraseña.                      |
| [troubleshooting.md](./troubleshooting.md) | Errores y estados que el código lanza o maneja, con causa y solución.                                                              |

## Orden de lectura sugerido

1. [implementacion.md](./implementacion.md) para integrar.
2. [referencia.md](./referencia.md) para consultar una API concreta.
3. [session-flow.md](./session-flow.md) para entender el comportamiento.
4. [troubleshooting.md](./troubleshooting.md) cuando algo falle.

## Alcance y fuentes

Todo sale del código del repo `konnectere-auth-web`. Cada entrada cita la ruta relativa y una línea aproximada. Los tests (`*.test.tsx`) se usan como evidencia de uso real.

Sólo se documenta lo que existe en el código. Lo que depende del BFF (`konnectere-auth-bff`) o del IdP se marca como fuera de este repo.

Lo que no está claro o no está tipado queda en la sección "Limitaciones conocidas" de [referencia.md](./referencia.md#limitaciones-conocidas).

## Verificación de los ejemplos

Los bloques de código de esta guía se compilaron con TypeScript (`tsc`, versión 7.0.2 del `node_modules` del repo) con `strict` activado. Compilaron contra el fuente de `src/index.ts` del paquete, con el alias `@konnectere/auth-web` apuntando a ese fuente. Las dependencias (`react`, `react-router`, `@tanstack/react-query`, `@konnectere/ui`, `@konnectere/contracts`) se resolvieron desde el `node_modules` del repo, en solo lectura.

Limitaciones de la verificación:

- Se comprobó sólo el tipado. No se ejecutaron los componentes en un navegador ni contra un BFF real.
- Los endpoints del BFF no se llamaron. Las rutas y métodos se leyeron del código (`src/api/auth-client.ts`).
- Los ejemplos de `implementacion.md` que dependen de `ThemeProvider` usan la firma de `@konnectere/ui` tal como está en `node_modules`.

## Versiones y referencias

- Contrato `@konnectere/contracts` del paquete: `^1.1.0` como peer (`package.json`), versión `1.5.0` en el `node_modules` del repo.
- El shell declara `@konnectere/konnectere-auth-web@1.0.4-beta.1`. Confirmar la versión que usa cada proyecto (ver [implementacion.md](./implementacion.md#2-instalar-con-alias-de-importación)).
