import { ProblemError, type Permission } from '@konnectere/contracts';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuthClient } from '../api/auth-client';
import type { AuthSession } from '../api/types';
import { BASE, bff, problem, sampleSession, server } from '../test/bff';
import { makeQueryClient, renderWithProviders } from '../test/render';
import { setupBffServer } from '../test/setup-msw';
import { RequireAuth, RequirePermission } from './guards';
import { sessionQueryKey } from './keys';
import { usePermission, useSession } from './session-context';
import { createSessionReader } from './session-reader';
import { SessionProvider } from './session-provider';

setupBffServer();

function Probe() {
  const { status, session, hasPermission, logout, refresh, error } = useSession();
  const canRead = usePermission('crm:contacts.read');
  return (
    <div>
      <output data-testid="status">{status}</output>
      <output data-testid="user">{session?.username ?? '-'}</output>
      <output data-testid="can-read">{String(canRead)}</output>
      <output data-testid="can-all">
        {String(hasPermission(['crm:contacts.read', 'crm:deals.read'], 'all'))}
      </output>
      <output data-testid="error">{error ? 'error' : 'ok'}</output>
      <button onClick={() => void logout()}>logout</button>
      <button onClick={() => void refresh()}>refresh</button>
    </div>
  );
}

describe('SessionProvider', () => {
  it('pasa de loading a authenticated con permisos evaluados', async () => {
    bff.session = sampleSession;
    renderWithProviders(<Probe />);
    expect(screen.getByTestId('status')).toHaveTextContent('loading');
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('user')).toHaveTextContent('ana');
    expect(screen.getByTestId('can-read')).toHaveTextContent('true');
    expect(screen.getByTestId('can-all')).toHaveTextContent('false');
  });

  it('un 401 es estado anónimo sin error ni permisos', async () => {
    renderWithProviders(<Probe />);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(screen.getByTestId('can-read')).toHaveTextContent('false');
    expect(screen.getByTestId('error')).toHaveTextContent('ok');
  });

  it('un error de servidor deja status error (no anónimo) y expone el error', async () => {
    server.use(http.get(`${BASE}/session`, () => problem(503, 'Unavailable')));
    renderWithProviders(<Probe />, { session: { client: undefined } });
    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('error'), {
      timeout: 4000,
    });
    expect(screen.getByTestId('status')).toHaveTextContent('error');
  });

  it('refresh re-lee la sesión', async () => {
    bff.session = sampleSession;
    const user = userEvent.setup();
    renderWithProviders(<Probe />);
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('ana'));
    bff.session = { ...sampleSession, username: 'beto' };
    await user.click(screen.getByText('refresh'));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('beto'));
  });

  it('logout sin endSessionUrl pasa a anónimo y avisa', async () => {
    bff.session = sampleSession;
    const redirect = vi.fn();
    const onLoggedOut = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Probe />, { session: { redirect, onLoggedOut } });
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    await user.click(screen.getByText('logout'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(redirect).not.toHaveBeenCalled();
    expect(onLoggedOut).toHaveBeenCalledOnce();
    expect(bff.calls).toContain('logout');
  });

  it('logout con endSessionUrl navega al IdP', async () => {
    bff.session = sampleSession;
    bff.endSessionUrl = 'https://idp.example.test/logout?id_token_hint=x';
    const redirect = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Probe />, { session: { redirect } });
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    await user.click(screen.getByText('logout'));
    await waitFor(() => expect(redirect).toHaveBeenCalledWith(bff.endSessionUrl));
    expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
  });

  it('logout tolera un 401 (sesión ya caducada) y limpia otras consultas', async () => {
    bff.session = sampleSession;
    server.use(http.post(`${BASE}/logout`, () => problem(401, 'Unauthorized')));
    const user = userEvent.setup();
    const { queryClient } = renderWithProviders(<Probe />);
    queryClient.setQueryData(['otro', 'dato'], 1);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    await user.click(screen.getByText('logout'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(queryClient.getQueryData(['otro', 'dato'])).toBeUndefined();
  });

  it('useSession fuera del provider lanza', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/SessionProvider/);
    spy.mockRestore();
  });
});

describe('refresh proactivo', () => {
  afterEach(() => vi.useRealTimers());

  function stubClient(overrides: Partial<AuthClient>): AuthClient {
    return { baseUrl: '/x', ...overrides } as AuthClient;
  }

  function mount(client: AuthClient, skew = 60_000) {
    const queryClient = makeQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <SessionProvider client={client} refetchInterval={false} refreshSkewMs={skew}>
          <Probe />
        </SessionProvider>
      </QueryClientProvider>,
    );
    return queryClient;
  }

  it('renueva antes de expiresAt y reprograma con la nueva expiración', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const now = Date.now();
    const first: AuthSession = { ...sampleSession, expiresAt: now + 90_000 };
    const renewed: AuthSession = {
      ...sampleSession,
      username: 'renovada',
      expiresAt: now + 600_000,
    };
    const refresh = vi.fn().mockResolvedValue(renewed);
    const client = stubClient({ session: vi.fn().mockResolvedValue(first), refresh });
    mount(client);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.getByTestId('user')).toHaveTextContent('ana');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(29_000);
    });
    expect(refresh).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByTestId('user')).toHaveTextContent('renovada');
  });

  it('si el refresh responde 401 queda anónimo', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const first: AuthSession = { ...sampleSession, expiresAt: Date.now() + 90_000 };
    const refresh = vi
      .fn()
      .mockRejectedValue(new ProblemError({ title: 'Unauthorized', status: 401 }));
    mount(stubClient({ session: vi.fn().mockResolvedValue(first), refresh }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000);
    });
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
  });

  it('si el refresh no extiende la sesión no entra en bucle: re-lee al expirar', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const first: AuthSession = { ...sampleSession, expiresAt: Date.now() + 90_000 };
    const refresh = vi.fn().mockResolvedValue(first);
    const read = vi
      .fn()
      .mockResolvedValueOnce(first)
      .mockRejectedValue(new ProblemError({ title: 'Unauthorized', status: 401 }));
    mount(stubClient({ session: read, refresh }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(80_000);
    });
    expect(refresh).toHaveBeenCalledOnce();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(refresh).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
  });

  it('un fallo de red al renovar re-lee la sesión', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const first: AuthSession = { ...sampleSession, expiresAt: Date.now() + 90_000 };
    const read = vi.fn().mockResolvedValue(first);
    const refresh = vi.fn().mockRejectedValue(new TypeError('network'));
    mount(stubClient({ session: read, refresh }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000);
    });
    expect(read.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('refreshSkewMs=0 desactiva el refresh proactivo', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const first: AuthSession = { ...sampleSession, expiresAt: Date.now() + 90_000 };
    const refresh = vi.fn();
    mount(stubClient({ session: vi.fn().mockResolvedValue(first), refresh }), 0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('guards', () => {
  const routes = (child: React.ReactElement) => [
    { path: '/private/*', element: child },
    { path: '/auth/login', element: <p>pantalla login</p> },
  ];

  it('RequireAuth redirige a login con returnTo de la ubicación actual', async () => {
    renderWithProviders(null, {
      route: '/private/doc?x=1#h',
      routes: routes(
        <RequireAuth>
          <p>secreto</p>
        </RequireAuth>,
      ),
    });
    expect(await screen.findByText('pantalla login')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      `/auth/login?returnTo=${encodeURIComponent('/private/doc?x=1#h')}`,
    );
    expect(screen.queryByText('secreto')).not.toBeInTheDocument();
  });

  it('RequireAuth con error de servidor no redirige, muestra error y recupera al reintentar', async () => {
    bff.session = sampleSession;
    let fail = true;
    server.use(
      http.get(`${BASE}/session`, () =>
        fail ? problem(503, 'Unavailable') : HttpResponse.json(sampleSession),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(null, {
      route: '/private/doc',
      routes: routes(
        <RequireAuth>
          <p>secreto</p>
        </RequireAuth>,
      ),
      session: { client: undefined },
    });
    const retry = await screen.findByRole('button', { name: 'Reintentar' }, { timeout: 4000 });
    expect(screen.getByTestId('location')).toHaveTextContent('/private/doc');
    expect(screen.queryByText('pantalla login')).not.toBeInTheDocument();
    fail = false;
    await user.click(retry);
    expect(await screen.findByText('secreto')).toBeInTheDocument();
  });

  it('RequireAuth muestra el fallback mientras carga y el contenido con sesión', async () => {
    bff.session = sampleSession;
    renderWithProviders(null, {
      route: '/private/x',
      routes: routes(
        <RequireAuth fallback={<p>cargando sesión</p>}>
          <p>secreto</p>
        </RequireAuth>,
      ),
    });
    expect(screen.getByText('cargando sesión')).toBeInTheDocument();
    expect(await screen.findByText('secreto')).toBeInTheDocument();
  });

  it('RequireAuth respeta loginPath', async () => {
    renderWithProviders(null, {
      route: '/private/x',
      routes: [
        {
          path: '/private/*',
          element: (
            <RequireAuth loginPath="/entrar">
              <p>x</p>
            </RequireAuth>
          ),
        },
        { path: '/entrar', element: <p>entrar</p> },
      ],
    });
    expect(await screen.findByText('entrar')).toBeInTheDocument();
  });

  const guarded = (permission: Permission | Permission[], mode?: 'any' | 'all') => (
    <RequirePermission permission={permission} {...(mode ? { mode } : {})}>
      <p>contenido</p>
    </RequirePermission>
  );

  it('RequirePermission deja pasar con permiso', async () => {
    bff.session = sampleSession;
    renderWithProviders(guarded('crm:contacts.read'));
    expect(await screen.findByText('contenido')).toBeInTheDocument();
  });

  it('RequirePermission muestra 403 sin permiso', async () => {
    bff.session = sampleSession;
    renderWithProviders(guarded('billing:invoices.read'));
    expect(await screen.findByText('Acceso denegado')).toBeInTheDocument();
    expect(screen.queryByText('contenido')).not.toBeInTheDocument();
  });

  it('RequirePermission distingue any de all', async () => {
    bff.session = sampleSession;
    const any = renderWithProviders(guarded(['crm:contacts.read', 'billing:invoices.read'], 'any'));
    expect(await screen.findByText('contenido')).toBeInTheDocument();
    any.unmount();
    renderWithProviders(guarded(['crm:contacts.read', 'billing:invoices.read'], 'all'));
    expect(await screen.findByText('Acceso denegado')).toBeInTheDocument();
  });

  it('platform:admin concede todo y se acepta un 403 personalizado', async () => {
    bff.session = { ...sampleSession, permissions: ['platform:admin'] };
    renderWithProviders(guarded('billing:invoices.read'));
    expect(await screen.findByText('contenido')).toBeInTheDocument();

    bff.session = sampleSession;
    renderWithProviders(
      <RequirePermission permission="x:y.z" forbidden={<p>no pasás</p>}>
        <p>contenido</p>
      </RequirePermission>,
    );
    expect(await screen.findByText('no pasás')).toBeInTheDocument();
  });
});

describe('createSessionReader', () => {
  it('lee la sesión de la caché, evalúa permisos y notifica cambios', () => {
    const queryClient = makeQueryClient();
    const reader = createSessionReader(queryClient);
    expect(reader.current()).toBeNull();
    expect(reader.can('crm:contacts.read')).toBe(false);

    const listener = vi.fn();
    const unsubscribe = reader.subscribe(listener);
    queryClient.setQueryData(['otra'], 1);
    expect(listener).not.toHaveBeenCalled();

    queryClient.setQueryData(sessionQueryKey, sampleSession);
    expect(listener).toHaveBeenLastCalledWith(sampleSession);
    expect(reader.current()).toEqual(sampleSession);
    expect(reader.can('crm:contacts.read')).toBe(true);
    expect(reader.can(['crm:contacts.read', 'x:y.z'], 'all')).toBe(false);

    queryClient.setQueryData(sessionQueryKey, null);
    expect(listener).toHaveBeenLastCalledWith(null);
    const calls = listener.mock.calls.length;
    unsubscribe();
    queryClient.setQueryData(sessionQueryKey, sampleSession);
    expect(listener).toHaveBeenCalledTimes(calls);
  });
});

describe('createAuthClient + SessionProvider sin client explícito', () => {
  it('usa baseUrl y devuelve HttpResponse del BFF simulado', async () => {
    server.use(http.get('/otro/v9/session', () => HttpResponse.json(sampleSession)));
    renderWithProviders(<Probe />, { session: { baseUrl: '/otro/v9' } });
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
  });
});
