import { createEventBus, createFetchHttpClient } from '@konnectere/contracts';
import { Button, I18nProvider, LocaleSwitcher, ThemeProvider } from '@konnectere/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, Outlet, RouterProvider, type RouteObject } from 'react-router';
import { authModule, createSessionReader, RequireAuth, SessionProvider, useSession } from '../src';
import './styles.css';

const queryClient = new QueryClient();
const http = createFetchHttpClient({ moduleId: 'auth' });
void authModule.init?.({
  http,
  env: {},
  events: createEventBus(),
  session: createSessionReader(queryClient),
});

function Layout() {
  const { status, session, logout } = useSession();
  return (
    <div className="min-h-screen">
      <header className="flex items-center gap-4 border-b border-border p-3 text-sm">
        <Link to="/">Inicio</Link>
        <Link to="/auth/profile">Perfil</Link>
        <Link to="/auth/security">Seguridad</Link>
        <LocaleSwitcher className="ml-auto" />
        <span className="text-muted-foreground">
          {status === 'authenticated' ? session?.username : status}
        </span>
        {status === 'authenticated' ? (
          <Button size="sm" variant="outline" onClick={() => void logout()}>
            Salir
          </Button>
        ) : (
          <Link to="/auth/login">Ingresar</Link>
        )}
      </header>
      <Outlet />
    </div>
  );
}

function Home() {
  const { session } = useSession();
  return (
    <section className="p-6">
      <h1 className="text-xl font-semibold">Host de desarrollo</h1>
      <pre className="mt-4 rounded-md bg-muted p-3 text-xs" data-testid="session-json">
        {JSON.stringify(session, null, 2)}
      </pre>
    </section>
  );
}

const authRoutes: RouteObject[] = [
  ...(authModule.routes.public ?? []),
  ...authModule.routes.private,
];

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        index: true,
        element: (
          <RequireAuth>
            <Home />
          </RequireAuth>
        ),
      },
      { path: authModule.basePath.slice(1), children: authRoutes },
    ],
  },
]);

const root = document.getElementById('root');
if (!root) throw new Error('#root no encontrado');
createRoot(root).render(
  <StrictMode>
    <I18nProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <SessionProvider onLoggedOut={() => void router.navigate('/auth/logged-out')}>
            <RouterProvider router={router} />
          </SessionProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </I18nProvider>
  </StrictMode>,
);
