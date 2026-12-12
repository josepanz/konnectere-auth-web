import { hasPermission, type SessionReader } from '@konnectere/contracts';
import type { QueryClient } from '@tanstack/react-query';
import type { AuthSession } from '../api/types';
import { sessionQueryKey } from './keys';

/** Implementa `SessionReader` del contrato (para `ModuleContext.session`) sobre la caché de `SessionProvider`. */
export function createSessionReader(queryClient: QueryClient): SessionReader {
  const current = (): AuthSession | null =>
    queryClient.getQueryData<AuthSession | null>(sessionQueryKey) ?? null;

  return {
    current,
    can: (required, mode) => {
      const session = current();
      return session ? hasPermission(session.permissions, required, mode) : false;
    },
    subscribe(listener) {
      let last = current();
      return queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' && event.type !== 'removed') return;
        if (sessionQueryKey.some((part, i) => event.query.queryKey[i] !== part)) return;
        const next = current();
        if (next === last) return;
        last = next;
        listener(next);
      });
    },
  };
}
