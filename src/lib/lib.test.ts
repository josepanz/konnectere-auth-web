import { ProblemError } from '@konnectere/contracts';
import { describe, expect, it } from 'vitest';
import { groupPermissionsByModule } from './permissions';
import { fieldErrorsFromProblem, problemStatus } from './problem';
import { safeReturnTo } from './return-to';

describe('safeReturnTo', () => {
  it('acepta rutas relativas y mismo origen', () => {
    expect(safeReturnTo('/crm/a?x=1#h')).toBe('/crm/a?x=1#h');
    expect(safeReturnTo(`${window.location.origin}/ok?y=2`)).toBe('/ok?y=2');
  });
  it('rechaza otros orígenes, protocol-relative y vacíos', () => {
    expect(safeReturnTo('https://evil.example/x')).toBe('/');
    expect(safeReturnTo('//evil.example')).toBe('/');
    expect(safeReturnTo('/\\evil.example')).toBe('/');
    expect(safeReturnTo('javascript:alert(1)')).toBe('/');
    expect(safeReturnTo(null, '/home')).toBe('/home');
    expect(safeReturnTo('http://[::1', '/f')).toBe('/f');
  });
});

describe('problem helpers', () => {
  const err = (extra: Record<string, unknown> = {}) =>
    new ProblemError({ title: 'x', status: 422, ...extra });
  it('problemStatus', () => {
    expect(problemStatus(err())).toBe(422);
    expect(problemStatus(new Error('x'))).toBeUndefined();
  });
  it('fieldErrorsFromProblem usa errors, detail o nada', () => {
    expect(
      fieldErrorsFromProblem(
        err({ errors: { password: ['corta', 'común'], confirm: 'x', n: 3 } }),
        'p',
      ),
    ).toEqual({ password: 'corta común', confirm: 'x' });
    expect(fieldErrorsFromProblem(err({ detail: 'mal' }), 'password')).toEqual({ password: 'mal' });
    expect(fieldErrorsFromProblem(err({ errors: [] }), 'password')).toEqual({});
    expect(fieldErrorsFromProblem(new Error('x'), 'password')).toEqual({});
  });
});

describe('groupPermissionsByModule', () => {
  it('agrupa y ordena por módulo', () => {
    expect(
      groupPermissionsByModule(['crm:b.read', 'admin:users.read', 'crm:a.read', 'platform:admin']),
    ).toEqual([
      { module: 'admin', permissions: ['admin:users.read'] },
      { module: 'crm', permissions: ['crm:a.read', 'crm:b.read'] },
      { module: 'platform', permissions: ['platform:admin'] },
    ]);
  });
});
