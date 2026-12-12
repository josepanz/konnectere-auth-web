import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { AuthProvider, AuthSession, LoginEvent } from '../api/types';

export const BASE = '/api/auth/v1';

export const sampleSession: AuthSession = {
  userId: 'u-1',
  provider: 'local',
  authMethod: 'local',
  username: 'ana',
  email: 'ana@example.test',
  displayName: 'Ana Prueba',
  roles: ['admin'],
  permissions: ['crm:contacts.read', 'crm:contacts.update', 'admin:users.read'],
  expiresAt: Date.now() + 30 * 60_000,
};

export const sampleProviders: AuthProvider[] = [
  { id: 'keycloak', type: 'oidc', displayName: 'Keycloak', icon: 'key', flow: 'redirect' },
  { id: 'local', type: 'local', displayName: 'Cuenta local', flow: 'credentials' },
];

export function problem(status: number, title: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { type: 'about:blank', title, status, ...extra },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

export function makeEvents(count: number, offset = 0): LoginEvent[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `e-${offset + i}`,
    type: 'login',
    provider: 'local',
    method: 'local',
    ip: `10.0.0.${offset + i}`,
    userAgent: 'TestAgent/1.0',
    createdAt: '2026-12-01T10:00:00.000Z',
  }));
}

/** Estado mutable del BFF simulado (sesión activa o no). */
export const bff = {
  session: null as AuthSession | null,
  providers: sampleProviders,
  endSessionUrl: null as string | null,
  calls: [] as string[],
};

export function resetBff(): void {
  bff.session = null;
  bff.providers = sampleProviders;
  bff.endSessionUrl = null;
  bff.calls = [];
}

export const handlers = [
  http.get(`${BASE}/providers`, () => HttpResponse.json({ providers: bff.providers })),
  http.get(`${BASE}/session`, () =>
    bff.session ? HttpResponse.json(bff.session) : problem(401, 'Unauthorized'),
  ),
  http.post(`${BASE}/login/local`, async ({ request }) => {
    const body = (await request.json()) as {
      identifier: string;
      password: string;
      returnTo?: string;
    };
    bff.calls.push(`login:${body.identifier}`);
    if (body.password !== 'correcta') return problem(401, 'Unauthorized');
    bff.session = sampleSession;
    return HttpResponse.json({ session: sampleSession, returnTo: body.returnTo ?? '/' });
  }),
  http.post(`${BASE}/password/forgot`, () => new HttpResponse(null, { status: 202 })),
  http.post(`${BASE}/password/reset`, async ({ request }) => {
    const body = (await request.json()) as { token: string; password: string };
    if (body.token.startsWith('bad')) return problem(401, 'Unauthorized');
    if (body.password.length < 8) {
      return problem(422, 'Unprocessable Entity', {
        detail: 'Contraseña inválida: mínimo 8 caracteres',
      });
    }
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(`${BASE}/refresh`, () => {
    bff.calls.push('refresh');
    return bff.session ? HttpResponse.json(bff.session) : problem(401, 'Unauthorized');
  }),
  http.post(`${BASE}/session/permissions/refresh`, () => {
    bff.calls.push('permissions');
    if (!bff.session) return problem(401, 'Unauthorized');
    bff.session = { ...bff.session, permissions: [...bff.session.permissions, 'crm:deals.read'] };
    return HttpResponse.json(bff.session);
  }),
  http.post(`${BASE}/logout`, () => {
    bff.calls.push('logout');
    bff.session = null;
    return HttpResponse.json({ endSessionUrl: bff.endSessionUrl });
  }),
  http.get(`${BASE}/me/login-events`, ({ request }) => {
    const cursor = new URL(request.url).searchParams.get('cursor');
    return cursor
      ? HttpResponse.json({ items: makeEvents(2, 3), nextCursor: null })
      : HttpResponse.json({ items: makeEvents(3), nextCursor: 'c-1' });
  }),
];

export const server = setupServer(...handlers);
