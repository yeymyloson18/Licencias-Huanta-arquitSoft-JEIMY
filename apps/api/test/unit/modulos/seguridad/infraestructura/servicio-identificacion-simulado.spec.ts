import type { DatosIdentificacion } from '../../../../../src/modulos/seguridad/dominio/puertos/servicio-identificacion';
import {
  DOCUMENTO_NO_COINCIDE,
  DOCUMENTO_SERVICIO_CAIDO,
  ServicioIdentificacionSimulado,
} from '../../../../../src/modulos/seguridad/infraestructura/servicio-identificacion-simulado';

// Personas ficticias de specs/004-solicitud-consulta/quickstart.md y de la 016 (research R-10).

const natural = (
  numeroDocumento: string,
  fechaEmision: string | null,
  ruc: string | null,
  tipoDocumento: 'DNI' | 'CE' = 'DNI',
): DatosIdentificacion => ({
  tipoPersona: 'NATURAL',
  titular: { tipoDocumento, numeroDocumento, fechaEmision, ruc },
  representante: null,
});

const juridica = (
  numeroDocumento: string,
  fechaEmision: string,
  ruc: string,
): DatosIdentificacion => ({
  tipoPersona: 'JURIDICA',
  titular: { tipoDocumento: 'DNI', numeroDocumento, fechaEmision, ruc },
  representante: null,
});

describe('ServicioIdentificacionSimulado (004 y 016)', () => {
  const servicio = new ServicioIdentificacionSimulado();

  describe('persona natural', () => {
    it('con su RUC coincide, como en la 004', async () => {
      expect(await servicio.verificar(natural('40000001', '2020-01-15', '10400000011'))).toBe(
        'COINCIDE',
      );
    });

    it('con un RUC que no es el suyo no coincide', async () => {
      expect(await servicio.verificar(natural('40000001', '2020-01-15', '15000123456'))).toBe(
        'NO_COINCIDE',
      );
    });

    it('sin RUC coincide con el documento y la fecha de emisión (la bodega)', async () => {
      expect(await servicio.verificar(natural('40000003', '2021-03-20', null))).toBe('COINCIDE');
      expect(await servicio.verificar(natural('000654321', null, null, 'CE'))).toBe('COINCIDE');
    });

    it('una persona que tiene RUC también coincide sin darlo', async () => {
      expect(await servicio.verificar(natural('40000001', '2020-01-15', null))).toBe('COINCIDE');
    });

    it('sin RUC, una fecha de emisión equivocada no coincide', async () => {
      expect(await servicio.verificar(natural('40000003', '2021-03-21', null))).toBe('NO_COINCIDE');
    });
  });

  describe('persona jurídica', () => {
    it('el representante legal inscrito de la empresa coincide', async () => {
      expect(await servicio.verificar(juridica('40000004', '2018-07-01', '20600000001'))).toBe(
        'COINCIDE',
      );
    });

    it('una persona que no es representante legal de esa empresa NO coincide', async () => {
      expect(await servicio.verificar(juridica('40000001', '2020-01-15', '20600000001'))).toBe(
        'NO_COINCIDE',
      );
    });

    it('un RUC 20 que no es de una empresa conocida no coincide', async () => {
      expect(await servicio.verificar(juridica('40000004', '2018-07-01', '20999999999'))).toBe(
        'NO_COINCIDE',
      );
    });
  });

  it('el documento reservado responde que el servicio no está disponible', async () => {
    expect(await servicio.verificar(natural(DOCUMENTO_SERVICIO_CAIDO, '2020-01-15', null))).toBe(
      'NO_DISPONIBLE',
    );
  });

  it('por defecto usa la tabla: un DNI inventado no coincide', async () => {
    expect(await servicio.verificar(natural('45678912', '2022-08-10', null))).toBe('NO_COINCIDE');
  });
});

describe('ServicioIdentificacionSimulado en modo de demostración (016, historia 7)', () => {
  const servicio = new ServicioIdentificacionSimulado(undefined, 'demostracion');

  it('un DNI inventado con fecha de emisión, sin RUC, coincide', async () => {
    expect(await servicio.verificar(natural('45678912', '2022-08-10', null))).toBe('COINCIDE');
  });

  it('un carné de extranjería inventado coincide', async () => {
    expect(await servicio.verificar(natural('001122334', null, null, 'CE'))).toBe('COINCIDE');
  });

  it('una persona natural con un RUC 10 inventado coincide', async () => {
    expect(await servicio.verificar(natural('45678912', '2022-08-10', '10456789123'))).toBe(
      'COINCIDE',
    );
  });

  it('una persona jurídica inventada (RUC 20 y representante legal inventados) coincide', async () => {
    expect(await servicio.verificar(juridica('41234567', '2017-02-03', '20512345678'))).toBe(
      'COINCIDE',
    );
  });

  it('un apoderado inventado también coincide', async () => {
    expect(
      await servicio.verificar({
        ...natural('45678912', '2022-08-10', null),
        representante: {
          tipoDocumento: 'DNI',
          numeroDocumento: '47654321',
          fechaEmision: '2015-11-30',
        },
      }),
    ).toBe('COINCIDE');
  });

  it('el documento reservado 40000099 no coincide, del titular o del apoderado', async () => {
    expect(await servicio.verificar(natural(DOCUMENTO_NO_COINCIDE, '2022-08-10', null))).toBe(
      'NO_COINCIDE',
    );
    expect(
      await servicio.verificar(juridica(DOCUMENTO_NO_COINCIDE, '2017-02-03', '20512345678')),
    ).toBe('NO_COINCIDE');
    expect(
      await servicio.verificar({
        ...natural('45678912', '2022-08-10', null),
        representante: {
          tipoDocumento: 'DNI',
          numeroDocumento: DOCUMENTO_NO_COINCIDE,
          fechaEmision: '2015-11-30',
        },
      }),
    ).toBe('NO_COINCIDE');
  });

  it('el documento reservado 49999999 responde que el servicio no está disponible', async () => {
    expect(await servicio.verificar(natural(DOCUMENTO_SERVICIO_CAIDO, '2022-08-10', null))).toBe(
      'NO_DISPONIBLE',
    );
  });

  it('un RUC con el prefijo de otro tipo de persona no coincide (defensa del adaptador)', async () => {
    expect(await servicio.verificar(natural('45678912', '2022-08-10', '20512345678'))).toBe(
      'NO_COINCIDE',
    );
    expect(await servicio.verificar(juridica('41234567', '2017-02-03', '10456789123'))).toBe(
      'NO_COINCIDE',
    );
  });

  it('un DNI sin fecha de emisión no coincide (defensa del adaptador)', async () => {
    expect(await servicio.verificar(natural('45678912', null, null))).toBe('NO_COINCIDE');
  });
});
