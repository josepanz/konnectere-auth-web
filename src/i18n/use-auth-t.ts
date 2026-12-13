import { useT, type TFunction } from '@konnectere/ui';
import { authMessages } from './messages';

/** Traductor del namespace `auth` (referencia `authMessages` para que el catálogo se registre siempre). */
export function useAuthT(): TFunction {
  return useT(authMessages.ns);
}
