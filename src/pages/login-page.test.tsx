import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { BASE, bff, problem, sampleSession, server } from '../test/bff';
import { renderWithProviders } from '../test/render';
import { setupBffServer } from '../test/setup-msw';
import { LoginPage } from './login-page';

setupBffServer();

const route = (search = '') => `/auth/login${search}`;

describe('LoginPage', () => {
  it('muestra un botón por proveedor OIDC con enlace al BFF y el formulario local', async () => {
    renderWithProviders(<LoginPage />, { route: route('?returnTo=%2Fcrm%2Fcontacts') });
    const link = await screen.findByRole('link', { name: /Continuar con Keycloak/ });
    expect(link).toHaveAttribute(
      'href',
      `${BASE}/login/keycloak?returnTo=${encodeURIComponent('/crm/contacts')}`,
    );
    expect(screen.getByLabelText('Usuario o correo')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
  });

  it('el título es un único h1 sin encabezados anidados', async () => {
    const { container } = renderWithProviders(<LoginPage />, { route: route() });
    await screen.findByRole('link', { name: /Keycloak/ });
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.querySelector('h1,h2,h3')).toBeNull();
    expect(container.querySelector('h3 h1')).toBeNull();
  });

  it('sin proveedor de credenciales no muestra el formulario', async () => {
    bff.providers = [bff.providers[0]!];
    renderWithProviders(<LoginPage />, { route: route() });
    await screen.findByRole('link', { name: /Keycloak/ });
    expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument();
  });

  it('informa cuando no hay proveedores y cuando falla la carga', async () => {
    bff.providers = [];
    const first = renderWithProviders(<LoginPage />, { route: route() });
    expect(await screen.findByText(/No hay métodos/)).toBeInTheDocument();
    first.unmount();

    server.use(http.get(`${BASE}/providers`, () => problem(500, 'Error')));
    renderWithProviders(<LoginPage />, { route: route() });
    expect(await screen.findByText(/No pudimos cargar los métodos/)).toBeInTheDocument();
  });

  it('login local correcto navega a returnTo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { route: route('?returnTo=%2Fauth%2Fprofile') });
    await user.type(await screen.findByLabelText('Usuario o correo'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'correcta');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/auth/profile'));
    expect(bff.calls).toContain('login:ana');
  });

  it('login local 401 muestra un error genérico con foco y aria-live', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { route: route() });
    await user.type(await screen.findByLabelText('Usuario o correo'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'incorrecta');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Usuario o contraseña incorrectos.');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
    expect(alert).toHaveFocus();
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
    expect(screen.getByTestId('location')).toHaveTextContent('/auth/login');
  });

  it('mapea 400 y errores inesperados', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { route: route() });
    server.use(http.post(`${BASE}/login/local`, () => problem(400, 'Bad Request')));
    await user.type(await screen.findByLabelText('Usuario o correo'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'x');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText('Revisá los datos ingresados.')).toBeInTheDocument();
    server.use(http.post(`${BASE}/login/local`, () => HttpResponse.error()));
    await user.type(screen.getByLabelText('Contraseña'), 'x');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText(/No pudimos completar/)).toBeInTheDocument();
  });

  it('valida campos obligatorios', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, { route: route() });
    await user.click(await screen.findByRole('button', { name: 'Ingresar' }));
    expect(await screen.findAllByText('Este campo es obligatorio.')).toHaveLength(2);
  });

  it('con sesión activa redirige a returnTo', async () => {
    bff.session = sampleSession;
    renderWithProviders(<LoginPage />, { route: route('?returnTo=%2Fauth%2Fsecurity') });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/auth/security'));
  });

  it('muestra aviso de reset exitoso y de error del proveedor', async () => {
    renderWithProviders(<LoginPage />, { route: route('?reset=1&error=access_denied') });
    expect(await screen.findByText(/Contraseña actualizada/)).toBeInTheDocument();
    expect(screen.getByText(/No pudimos iniciar sesión con ese proveedor/)).toBeInTheDocument();
  });
});
