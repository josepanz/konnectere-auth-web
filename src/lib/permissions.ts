import type { Permission } from '@konnectere/contracts';

/** Agrupa permisos `<modulo>:<recurso>.<accion>` por módulo (orden alfabético). */
export function groupPermissionsByModule(
  permissions: readonly Permission[],
): { module: string; permissions: Permission[] }[] {
  const groups = new Map<string, Permission[]>();
  for (const permission of permissions) {
    const module = permission.split(':')[0] ?? permission;
    const list = groups.get(module) ?? [];
    list.push(permission);
    groups.set(module, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([module, list]) => ({ module, permissions: [...list].sort() }));
}
