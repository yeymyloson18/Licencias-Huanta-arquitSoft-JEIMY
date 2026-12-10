import { rolesEfectivos, tieneAlgunRol } from './roles-efectivos';

describe('roles efectivos (023)', () => {
  it('el ADMINISTRADOR cuenta con todos los roles', () => {
    expect(rolesEfectivos(['ADMINISTRADOR'])).toEqual([
      'MESA_PARTES',
      'EVALUADOR',
      'INSPECTOR',
      'CAJA',
      'JEFATURA',
      'ADMINISTRADOR',
    ]);
    expect(tieneAlgunRol(['ADMINISTRADOR'], ['CAJA'])).toBe(true);
  });

  it('los demás roles quedan como están', () => {
    expect(rolesEfectivos(['CAJA'])).toEqual(['CAJA']);
    expect(rolesEfectivos([])).toEqual([]);
    expect(tieneAlgunRol(['CAJA'], ['JEFATURA', 'EVALUADOR'])).toBe(false);
    expect(tieneAlgunRol(['EVALUADOR'], ['JEFATURA', 'EVALUADOR'])).toBe(true);
  });
});
