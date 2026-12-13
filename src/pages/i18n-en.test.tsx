import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RequirePermission } from '../session/guards';
import { bff, sampleSession } from '../test/bff';
import { renderWithProviders } from '../test/render';
import { setupBffServer } from '../test/setup-msw';
import { ForgotPasswordPage } from './forgot-password-page';
import { LoggedOutPage } from './logged-out-page';
import { LoginPage } from './login-page';
import { ProfilePage } from './profile-page';
import { ResetPasswordPage } from './reset-password-page';
import { SecurityPage } from './security-page';

setupBffServer();

describe('páginas de auth en inglés', () => {
  it('login', async () => {
    renderWithProviders(<LoginPage />, { route: '/auth/login', locale: 'en' });
    expect(await screen.findByRole('link', { name: /Continue with Keycloak/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Username or email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('recuperar contraseña y sesión cerrada', () => {
    renderWithProviders(<ForgotPasswordPage />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'Send instructions' })).toBeInTheDocument();
    renderWithProviders(<LoggedOutPage />, { locale: 'en' });
    expect(screen.getByText('You signed out successfully.')).toBeInTheDocument();
  });

  it('nueva contraseña: sin token y política', () => {
    renderWithProviders(<ResetPasswordPage />, { route: '/auth/reset-password', locale: 'en' });
    expect(screen.getByText('The link is not valid. Request a new one.')).toBeInTheDocument();
    renderWithProviders(<ResetPasswordPage />, {
      route: '/auth/reset-password?token=abc',
      locale: 'en',
    });
    expect(screen.getByText('Password policy')).toBeInTheDocument();
    expect(screen.getByText(/Avoid common passwords/)).toBeInTheDocument();
  });

  it('perfil con método y fecha localizados', async () => {
    bff.session = sampleSession;
    renderWithProviders(<ProfilePage />, { locale: 'en' });
    expect(await screen.findByText('Local password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh permissions' })).toBeInTheDocument();
    expect(screen.getByText('Session expires')).toBeInTheDocument();
  });

  it('seguridad', async () => {
    bff.session = sampleSession;
    renderWithProviders(<SecurityPage />, { locale: 'en' });
    const table = await screen.findByRole('table', { name: 'Security' });
    expect(within(table).getByText('Event')).toBeInTheDocument();
  });

  it('guard de permisos', async () => {
    bff.session = sampleSession;
    renderWithProviders(
      <RequirePermission permission={'nope:never' as never}>
        <p>secreto</p>
      </RequirePermission>,
      { locale: 'en' },
    );
    expect(await screen.findByText('Access denied')).toBeInTheDocument();
  });
});
