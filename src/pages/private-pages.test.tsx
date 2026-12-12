import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { bff, sampleSession } from '../test/bff';
import { renderWithProviders } from '../test/render';
import { setupBffServer } from '../test/setup-msw';
import { ProfilePage } from './profile-page';
import { SecurityPage } from './security-page';

setupBffServer();

describe('ProfilePage', () => {
  it('muestra datos de sesión y permisos agrupados por módulo', async () => {
    bff.session = sampleSession;
    renderWithProviders(<ProfilePage />);
    expect(await screen.findByText('Ana Prueba')).toBeInTheDocument();
    expect(screen.getByText('ana@example.test')).toBeInTheDocument();
    expect(screen.getByText('Contraseña local')).toBeInTheDocument();
    const crm = screen.getByRole('region', { name: 'crm' });
    expect(within(crm).getByText('crm:contacts.read')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'admin' })).toBeInTheDocument();
  });

  it('refresca permisos y los refleja', async () => {
    bff.session = sampleSession;
    const user = userEvent.setup();
    renderWithProviders(<ProfilePage />);
    await user.click(await screen.findByRole('button', { name: 'Refrescar permisos' }));
    expect(await screen.findByText('crm:deals.read')).toBeInTheDocument();
    expect(screen.getByText('Permisos actualizados.')).toBeInTheDocument();
  });

  it('informa si falla el refresco', async () => {
    bff.session = sampleSession;
    const user = userEvent.setup();
    renderWithProviders(<ProfilePage />);
    await screen.findByText('Ana Prueba');
    bff.session = null; // el BFF responderá 401
    await user.click(screen.getByRole('button', { name: 'Refrescar permisos' }));
    expect(await screen.findByText('No pudimos actualizar los permisos.')).toBeInTheDocument();
  });

  it('muestra roles y permisos vacíos y avatar', async () => {
    bff.session = {
      ...sampleSession,
      roles: [],
      permissions: [],
      email: undefined,
      displayName: undefined,
    };
    renderWithProviders(<ProfilePage />);
    expect(await screen.findByText('Sin roles')).toBeInTheDocument();
    expect(screen.getByText('Sin permisos asignados')).toBeInTheDocument();
  });
});

describe('SecurityPage', () => {
  it('lista eventos y carga más con el cursor', async () => {
    bff.session = sampleSession;
    const user = userEvent.setup();
    renderWithProviders(<SecurityPage />);
    expect(await screen.findByText('10.0.0.0')).toBeInTheDocument();
    expect(screen.getAllByText('TestAgent/1.0')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByText('10.0.0.4')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
  });
});
