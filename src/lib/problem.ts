import { ProblemError } from '@konnectere/contracts';

export function problemStatus(error: unknown): number | undefined {
  return error instanceof ProblemError ? error.status : undefined;
}

/**
 * Extrae errores por campo de un problem+json de validación (422/400).
 * Soporta la extensión `errors` (`{ campo: 'msg' | ['msg'] }`); si no existe y hay `detail`, lo asigna a `fallbackField`.
 */
export function fieldErrorsFromProblem(
  error: unknown,
  fallbackField: string,
): Record<string, string> {
  if (!(error instanceof ProblemError)) return {};
  const extra: unknown = error.problem['errors'];
  const out: Record<string, string> = {};
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
    for (const [field, value] of Object.entries(extra)) {
      const message = Array.isArray(value)
        ? value.filter((v) => typeof v === 'string').join(' ')
        : value;
      if (typeof message === 'string' && message) out[field] = message;
    }
  }
  if (Object.keys(out).length === 0 && error.problem.detail)
    out[fallbackField] = error.problem.detail;
  return out;
}
