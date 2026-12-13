import { createEventBus, moduleSchema, type HttpClient } from '@konnectere/contracts';
import { I18nProvider, useT } from '@konnectere/ui';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createAuthClient, DEFAULT_AUTH_BASE_URL } from './api/auth-client';
import { getDefaultAuthClient, setModuleHttp } from './api/default-client';
import { authText, setLocale } from './i18n/i18n';
import { authMessages } from './i18n/messages';
import authModule, { authModule as named } from './index';
import { sampleSession } from './test/bff';

function fakeHttp() {
  const get = vi.fn().mockResolvedValue({ providers: [] });
  const post = vi.fn().mockResolvedValue({});
  const http = {
    baseUrl: '/api/auth/v1',
    get,
    post,
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
  return { http: http as unknown as HttpClient, get, post };
}

describe('authModule', () => {
  it('es el default export y el named export', () => {
    expect(authModule).toBe(named);
  });

  it('cumple el esquema del contrato', () => {
    expect(() => moduleSchema.parse(authModule)).not.toThrow();
    expect(authModule.id).toBe('auth');
    expect(authModule.basePath).toBe('/auth');
  });

  it('declara rutas públicas y privadas', () => {
    expect(authModule.routes.public?.map((r) => r.path)).toEqual([
      'login',
      'forgot-password',
      'reset-password',
      'logged-out',
    ]);
    expect(authModule.routes.private.map((r) => r.path)).toEqual(['profile', 'security']);
  });

  it('navega con "Mi cuenta" y dos hijos con iconos', () => {
    const [account] = authModule.navigation;
    expect(account?.label).toBe('Mi cuenta');
    expect(account?.children?.map((c) => [c.label, c.path, c.icon])).toEqual([
      ['Perfil', '/auth/profile', 'user'],
      ['Seguridad', '/auth/security', 'shield'],
    ]);
  });

  it('init guarda el http del contexto y el locale', async () => {
    const { http, get } = fakeHttp();
    await authModule.init?.({
      http,
      env: {},
      events: createEventBus(),
      session: { current: () => null, can: () => false, subscribe: () => () => {} },
      i18n: { locale: 'en' },
    });
    const client = getDefaultAuthClient();
    await client.providers();
    expect(get).toHaveBeenCalledWith('/providers');
    expect(authText('en-US', 'login.title')).toBe('Sign in');
    const [account] = authModule.navigation;
    expect(account?.label).toBe('My account');
    expect(account?.children?.map((c) => c.label)).toEqual(['Profile', 'Security']);
    setLocale(undefined);
    await authModule.init?.({
      http,
      env: {},
      events: createEventBus(),
      session: { current: () => null, can: () => false, subscribe: () => () => {} },
    });
    expect(authModule.navigation[0]?.label).toBe('Mi cuenta');
    setModuleHttp(undefined);
    expect(getDefaultAuthClient().baseUrl).toBe(DEFAULT_AUTH_BASE_URL);
  });
});

describe('createAuthClient', () => {
  it('mapea los endpoints del contrato', async () => {
    const { http, get, post } = fakeHttp();
    get.mockResolvedValue({ items: [], nextCursor: null });
    const client = createAuthClient({ http });
    await client.session();
    await client.refresh();
    await client.refreshPermissions();
    await client.logout();
    await client.loginLocal({ identifier: 'a', password: 'b' });
    await client.forgotPassword({ identifier: 'a' });
    await client.resetPassword({ token: 't', password: 'p' });
    await client.loginEvents({ limit: 5, cursor: 'c' });
    expect(get).toHaveBeenCalledWith('/session');
    expect(get).toHaveBeenCalledWith('/me/login-events', {
      query: { limit: 5, cursor: 'c' },
    });
    expect(post.mock.calls.map((c: unknown[]) => c[0])).toEqual([
      '/refresh',
      '/session/permissions/refresh',
      '/logout',
      '/login/local',
      '/password/forgot',
      '/password/reset',
    ]);
    expect(client.loginUrl('kc')).toBe('/api/auth/v1/login/kc');
  });
});

describe('i18n', () => {
  function Title() {
    return <p>{useT('auth')('login.title')}</p>;
  }
  it('usa el locale del I18nProvider de ui', () => {
    render(
      <I18nProvider locale="en" disablePersistence>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
  });
  it('sin provider muestra es y authText cae en es', () => {
    render(<Title />);
    expect(screen.getByText('Iniciar sesión')).toBeInTheDocument();
    expect(authText('fr', 'login.title')).toBe('Iniciar sesión');
    expect(authText('es', 'no.existe')).toBe('no.existe');
  });
  it('es y en tienen las mismas claves y placeholders', () => {
    const { es, en } = authMessages.messages;
    expect(Object.keys(en ?? {}).sort()).toEqual(Object.keys(es ?? {}).sort());
    const holders = (text: string) => text.match(/\{\w+\}/g) ?? [];
    for (const [key, text] of Object.entries(es ?? {})) {
      expect(holders(en?.[key] ?? ''), key).toEqual(holders(text));
    }
  });
  it('expone la sesión de ejemplo coherente', () => {
    expect(sampleSession.permissions.length).toBeGreaterThan(0);
  });
});
