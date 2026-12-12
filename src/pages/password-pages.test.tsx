import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../test/render';
import { setupBffServer } from '../test/setup-msw';
import { ForgotPasswordPage } from './forgot-password-page';
import { LoggedOutPage } from './logged-out-page';
import { ResetPasswordPage } from './reset-password-page';

setupBffServer();

describe('ForgotPasswordPage', () => {
  it('envía y muestra una respuesta neutra', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText('Usuario o correo'), 'ana@example.test');
    await user.click(screen.getByRole('button', { name: 'Enviar instrucciones' }));
    expect(await screen.findByText(/Si la cuenta existe/)).toBeInTheDocument();
  });

  it('valida el campo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ForgotPasswordPage />);
    await user.click(screen.getByRole('button', { name: 'Enviar instrucciones' }));
    expect(await screen.findByText('Este campo es obligatorio.')).toBeInTheDocument();
  });
});

describe('ResetPasswordPage', () => {
  const route = (token?: string) => `/auth/reset-password${token ? `?token=${token}` : ''}`;
  const fill = async (user: ReturnType<typeof userEvent.setup>, pass: string, confirm = pass) => {
    await user.type(screen.getByLabelText('Nueva contraseña'), pass);
    await user.type(screen.getByLabelText('Repetir contraseña'), confirm);
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  };

  it('sin token ofrece pedir uno nuevo', () => {
    renderWithProviders(<ResetPasswordPage />, { route: route() });
    expect(screen.getByRole('alert')).toHaveTextContent(/enlace no es válido/);
    expect(screen.getByRole('link', { name: 'Pedir un enlace nuevo' })).toBeInTheDocument();
  });

  it('muestra la política de contraseña', () => {
    renderWithProviders(<ResetPasswordPage />, { route: route('tok-valido-1234567890') });
    expect(screen.getByRole('heading', { name: 'Política de contraseña' })).toBeInTheDocument();
  });

  it('422 mapea el error al campo contraseña', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordPage />, { route: route('tok-valido-1234567890') });
    await fill(user, 'corta');
    expect(await screen.findByText(/mínimo 8 caracteres/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nueva contraseña')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Nueva contraseña')).toHaveFocus();
  });

  it('401 informa enlace inválido', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordPage />, { route: route('bad-token-1234567890') });
    await fill(user, 'una-clave-larga-1');
    expect(await screen.findByText(/inválido o venció/)).toBeInTheDocument();
  });

  it('valida que las contraseñas coincidan', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordPage />, { route: route('tok-valido-1234567890') });
    await fill(user, 'una-clave-larga-1', 'otra');
    expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument();
  });

  it('éxito redirige al login con aviso', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordPage />, { route: route('tok-valido-1234567890') });
    await fill(user, 'una-clave-larga-1');
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/auth/login?reset=1'),
    );
  });
});

describe('LoggedOutPage', () => {
  it('enlaza al login', () => {
    renderWithProviders(<LoggedOutPage />);
    expect(screen.getByRole('link', { name: 'Volver a iniciar sesión' })).toHaveAttribute(
      'href',
      '/auth/login',
    );
  });
});
