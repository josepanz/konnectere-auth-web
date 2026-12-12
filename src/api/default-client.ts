import type { HttpClient } from '@konnectere/contracts';
import { createAuthClient, type AuthClient } from './auth-client';

let moduleHttp: HttpClient | undefined;
let cached: AuthClient | undefined;

/** Guarda el `http` del `ModuleContext` (lo llama `init(ctx)` del manifest). */
export function setModuleHttp(http: HttpClient | undefined): void {
  moduleHttp = http;
  cached = undefined;
}

/** Cliente por defecto: usa el `http` del módulo si `init` ya corrió; si no, `/api/auth/v1`. */
export function getDefaultAuthClient(): AuthClient {
  cached ??= createAuthClient(moduleHttp ? { http: moduleHttp } : {});
  return cached;
}
