/** Prefijo del módulo en el shell (coincide con `authModule.basePath`). */
export const AUTH_BASE_PATH = '/auth';

export const authPaths = {
  login: `${AUTH_BASE_PATH}/login`,
  forgotPassword: `${AUTH_BASE_PATH}/forgot-password`,
  resetPassword: `${AUTH_BASE_PATH}/reset-password`,
  loggedOut: `${AUTH_BASE_PATH}/logged-out`,
  profile: `${AUTH_BASE_PATH}/profile`,
  security: `${AUTH_BASE_PATH}/security`,
} as const;
