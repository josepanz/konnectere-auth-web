/**
 * Normaliza `returnTo` para navegación en la app: sólo rutas relativas (`/x`) o URLs del mismo origen.
 * Cualquier otra cosa (otro origen, `//host`, `javascript:`) cae en `fallback`.
 */
export function safeReturnTo(value: string | null | undefined, fallback = '/'): string {
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')) return value;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin === window.location.origin) return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    // inválida: fallback
  }
  return fallback;
}
