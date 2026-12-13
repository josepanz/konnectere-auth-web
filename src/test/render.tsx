import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nProvider, ThemeProvider } from '@konnectere/ui';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { SessionProvider, type SessionProviderProps } from '../session/session-provider';

export function makeQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

export interface RenderOptions {
  route?: string;
  /** Rutas a montar; por defecto una sola con `*`. */
  routes?: { path: string; element: ReactElement }[];
  queryClient?: QueryClient;
  session?: Partial<Omit<SessionProviderProps, 'children'>>;
  /** Idioma del `I18nProvider` de prueba. Por defecto `es`. */
  locale?: string;
}

/** Monta providers reales (I18n, Theme, Query, Router, Session) y una sonda de ubicación. */
export function renderWithProviders(
  ui: ReactElement | null,
  options: RenderOptions = {},
): RenderResult & { queryClient: QueryClient } {
  const queryClient = options.queryClient ?? makeQueryClient();
  const routes = options.routes ?? [{ path: '*', element: ui }];
  const result = render(
    <I18nProvider locale={options.locale ?? 'es'} disablePersistence>
      <ThemeProvider disablePersistence>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={[options.route ?? '/']}>
            <SessionProvider refetchInterval={false} {...options.session}>
              <Routes>
                {routes.map((r) => (
                  <Route key={r.path} path={r.path} element={r.element} />
                ))}
              </Routes>
              <LocationProbe />
            </SessionProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>
    </I18nProvider>,
  );
  return { ...result, queryClient };
}
