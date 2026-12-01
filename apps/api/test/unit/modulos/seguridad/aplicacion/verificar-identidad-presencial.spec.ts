import {
  ErrorDatosInvalidos,
  ErrorIdentidadNoCoincide,
  ErrorIdentificacionNoDisponible,
} from '../../../../../src/modulos/seguridad/aplicacion/errores';
import { VerificarIdentidadPresencial } from '../../../../../src/modulos/seguridad/aplicacion/verificar-identidad-presencial';
import type { DatosIdentidadAdministrado } from '../../../../../src/modulos/seguridad/dominio/identidad-administrado';
import { ServicioIdentificacionFalso } from './dobles-identidad';

// Datos FICTICIOS (specs/004-solicitud-consulta/quickstart.md).
const EXTRANJERO: DatosIdentidadAdministrado = {
  tipoPersona: 'NATURAL',
  tipoDocumento: 'CE',
  numeroDocumento: '000123456',
  ruc: '15000123456',
  celular: '987000002',
};

const EXIGE_RUC = { exigeRuc: true } as const;

describe('VerificarIdentidadPresencial (mesa de partes, 004)', () => {
  let servicio: ServicioIdentificacionFalso;
  let verificar: VerificarIdentidadPresencial;

  beforeEach(() => {
    servicio = new ServicioIdentificacionFalso();
    verificar = new VerificarIdentidadPresencial(servicio);
  });

  it('COINCIDE → válida, consultando al servicio sin enviar ningún código', async () => {
    await expect(verificar.ejecutar(EXTRANJERO, EXIGE_RUC)).resolves.toBeUndefined();

    expect(servicio.consultas).toEqual([
      {
        tipoPersona: 'NATURAL',
        titular: {
          tipoDocumento: 'CE',
          numeroDocumento: '000123456',
          fechaEmision: null,
          ruc: '15000123456',
        },
        representante: null,
      },
    ]);
  });

  it('NO_COINCIDE → error que no nombra el dato', async () => {
    servicio.resultado = 'NO_COINCIDE';

    const error: unknown = await verificar.ejecutar(EXTRANJERO, EXIGE_RUC).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorIdentidadNoCoincide);
    expect((error as Error).message).not.toMatch(/000123456|15000123456|987000002/);
  });

  it('NO_DISPONIBLE → servicio no disponible', async () => {
    servicio.resultado = 'NO_DISPONIBLE';

    await expect(verificar.ejecutar(EXTRANJERO, EXIGE_RUC)).rejects.toBeInstanceOf(
      ErrorIdentificacionNoDisponible,
    );
  });

  it('con representante comprueba las dos identidades', async () => {
    await verificar.ejecutar(
      {
        ...EXTRANJERO,
        representante: {
          tipoDocumento: 'DNI',
          numeroDocumento: '40000002',
          fechaEmision: '2019-05-10',
        },
      },
      EXIGE_RUC,
    );

    expect(servicio.consultas[0]?.representante).toEqual({
      tipoDocumento: 'DNI',
      numeroDocumento: '40000002',
      fechaEmision: '2019-05-10',
    });
  });

  describe('tipo de persona en mesa de partes (016, historia 2, R-09)', () => {
    const EMPRESA: DatosIdentidadAdministrado = {
      tipoPersona: 'JURIDICA',
      tipoDocumento: 'DNI',
      numeroDocumento: '40000004',
      fechaEmision: '2018-07-01',
      ruc: '20600000001',
      celular: '987000004',
    };
    const BODEGA = { exigeRuc: false } as const;

    it('la persona jurídica llega al servicio con su RUC 20, para comprobar al representante legal', async () => {
      await verificar.ejecutar(EMPRESA, EXIGE_RUC);

      expect(servicio.consultas).toEqual([
        {
          tipoPersona: 'JURIDICA',
          titular: {
            tipoDocumento: 'DNI',
            numeroDocumento: '40000004',
            fechaEmision: '2018-07-01',
            ruc: '20600000001',
          },
          representante: null,
        },
      ]);
    });

    it.each([
      ['JURIDICA sin RUC con la bodega', { ...EMPRESA, ruc: null }, BODEGA],
      ['JURIDICA con un RUC 10', { ...EMPRESA, ruc: '10400000011' }, EXIGE_RUC],
      ['NATURAL con un RUC 20', { ...EXTRANJERO, ruc: '20600000001' }, BODEGA],
      ['NATURAL sin RUC con una licencia que lo exige', { ...EXTRANJERO, ruc: null }, EXIGE_RUC],
    ])('%s se rechaza en ruc sin llegar al servicio', async (_, datos, exigencias) => {
      const error: unknown = await verificar.ejecutar(datos, exigencias).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ErrorDatosInvalidos);
      expect((error as ErrorDatosInvalidos).campos).toEqual(['ruc']);
      expect(servicio.consultas).toHaveLength(0);
    });

    it('la persona natural sin RUC registra la bodega', async () => {
      await expect(
        verificar.ejecutar({ ...EXTRANJERO, ruc: null }, BODEGA),
      ).resolves.toBeUndefined();
    });

    it('sin tipo de persona se rechaza en tipoPersona', async () => {
      const error: unknown = await verificar
        .ejecutar({ ...EXTRANJERO, tipoPersona: '' }, EXIGE_RUC)
        .catch((e: unknown) => e);

      expect((error as ErrorDatosInvalidos).campos).toContain('tipoPersona');
    });
  });

  it('un formato inválido no llega al servicio', async () => {
    await expect(
      verificar.ejecutar({ ...EXTRANJERO, ruc: '123' }, EXIGE_RUC),
    ).rejects.toBeInstanceOf(ErrorDatosInvalidos);
    expect(servicio.consultas).toHaveLength(0);
  });
});
