import { titularPublico } from '../../../src/compartido/dominio/titular-publico';

// El titular que se publica en la licencia y en el QR (006). Con la 016 (historia 2, T025), la persona
// jurídica guarda su razón social y el nombre de su representante legal: se publica la empresa.

describe('titularPublico', () => {
  it('con razón social (persona jurídica) publica la empresa, no al representante legal', () => {
    expect(
      titularPublico({
        razonSocial: 'Empresa Ficticia de Prueba S.A.C.',
        nombreTitular: 'Representante Legal de Prueba',
      }),
    ).toBe('Empresa Ficticia de Prueba S.A.C.');
  });

  it('sin razón social abrevia el nombre de la persona natural', () => {
    expect(titularPublico({ razonSocial: null, nombreTitular: 'Juana Pérez Quispe' })).toBe(
      'Juana P. Q.',
    );
  });

  it('una razón social en blanco cuenta como ausente', () => {
    expect(titularPublico({ razonSocial: '   ', nombreTitular: 'Juana Pérez' })).toBe('Juana P.');
  });
});
