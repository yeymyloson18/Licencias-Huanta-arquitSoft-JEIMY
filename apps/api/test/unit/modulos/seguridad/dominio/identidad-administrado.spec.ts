import {
  crearIdentidadAdministrado,
  type DatosIdentidadAdministrado,
  ErrorIdentidadInvalida,
} from '../../../../../src/modulos/seguridad/dominio/identidad-administrado';

// Reglas del tipo de persona y del RUC (016, data-model.md "Reglas de la identidad"). Datos FICTICIOS
// (specs/016-tipo-persona-ruc-bodega/quickstart.md).

const NATURAL: DatosIdentidadAdministrado = {
  tipoPersona: 'NATURAL',
  tipoDocumento: 'DNI',
  numeroDocumento: '40000001',
  fechaEmision: '2020-01-15',
  ruc: '10400000011',
  celular: '987000001',
};

const JURIDICA: DatosIdentidadAdministrado = {
  tipoPersona: 'JURIDICA',
  tipoDocumento: 'DNI',
  numeroDocumento: '40000004',
  fechaEmision: '2018-07-01',
  ruc: '20600000001',
  celular: '987000004',
};

const EXIGE_RUC = { exigeRuc: true } as const;
const NO_EXIGE_RUC = { exigeRuc: false } as const;

/** Campos rechazados, o `[]` si la identidad es válida. */
const camposRechazados = (
  datos: DatosIdentidadAdministrado,
  exigencias: { readonly exigeRuc: boolean },
): readonly string[] => {
  try {
    crearIdentidadAdministrado(datos, exigencias);
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(ErrorIdentidadInvalida);
    return (error as ErrorIdentidadInvalida).campos;
  }
};

describe('crearIdentidadAdministrado: tipo de persona y RUC (016)', () => {
  describe('persona jurídica', () => {
    it('con RUC 20 y el documento de su representante legal es válida', () => {
      const identidad = crearIdentidadAdministrado(JURIDICA, EXIGE_RUC);

      expect(identidad.tipoPersona).toBe('JURIDICA');
      expect(identidad.ruc).toBe('20600000001');
      expect(identidad.titular.numeroDocumento).toBe('40000004');
    });

    it.each([
      ['sin RUC', { ruc: null }],
      ['con el RUC vacío', { ruc: '   ' }],
      ['con un RUC 10', { ruc: '10400000011' }],
      ['con un RUC 15', { ruc: '15000123456' }],
      ['con un RUC 17', { ruc: '17000000001' }],
    ])('%s se rechaza en el campo ruc', (_caso, cambio) => {
      expect(camposRechazados({ ...JURIDICA, ...cambio }, EXIGE_RUC)).toEqual(['ruc']);
    });

    it('siempre da RUC, aunque la receta no lo exija (la bodega)', () => {
      expect(camposRechazados({ ...JURIDICA, ruc: null }, NO_EXIGE_RUC)).toEqual(['ruc']);
    });
  });

  describe('persona natural con una receta que exige RUC', () => {
    it('con RUC 10, 15 o 17 es válida', () => {
      for (const ruc of ['10400000011', '15000123456', '17000000001']) {
        expect(camposRechazados({ ...NATURAL, ruc }, EXIGE_RUC)).toEqual([]);
      }
    });

    it('sin RUC se rechaza en el campo ruc', () => {
      expect(camposRechazados({ ...NATURAL, ruc: null }, EXIGE_RUC)).toEqual(['ruc']);
      expect(camposRechazados({ ...NATURAL, ruc: undefined }, EXIGE_RUC)).toEqual(['ruc']);
    });

    it('con un RUC 20 (de empresa) se rechaza en el campo ruc', () => {
      expect(camposRechazados({ ...NATURAL, ruc: '20600000001' }, EXIGE_RUC)).toEqual(['ruc']);
    });
  });

  describe('persona natural con una receta que no exige RUC (la bodega, TUPA pág. 388)', () => {
    it('sin RUC es válida y su RUC queda nulo', () => {
      const identidad = crearIdentidadAdministrado(
        { ...NATURAL, numeroDocumento: '40000003', fechaEmision: '2021-03-20', ruc: null },
        NO_EXIGE_RUC,
      );

      expect(identidad.ruc).toBeNull();
      expect(identidad.tipoPersona).toBe('NATURAL');
    });

    it('con el carné de extranjería y sin RUC es válida', () => {
      expect(
        camposRechazados(
          {
            ...NATURAL,
            tipoDocumento: 'CE',
            numeroDocumento: '000654321',
            fechaEmision: null,
            ruc: undefined,
          },
          NO_EXIGE_RUC,
        ),
      ).toEqual([]);
    });

    it('si da RUC, debe empezar con 10, 15 o 17', () => {
      expect(camposRechazados(NATURAL, NO_EXIGE_RUC)).toEqual([]);
      expect(camposRechazados({ ...NATURAL, ruc: '20600000001' }, NO_EXIGE_RUC)).toEqual(['ruc']);
      expect(camposRechazados({ ...NATURAL, ruc: '123' }, NO_EXIGE_RUC)).toEqual(['ruc']);
    });
  });

  describe('lo común', () => {
    it('recorta los espacios del RUC', () => {
      expect(crearIdentidadAdministrado({ ...NATURAL, ruc: ' 10400000011 ' }, EXIGE_RUC).ruc).toBe(
        '10400000011',
      );
    });

    it('un tipo de persona desconocido se rechaza en el campo tipoPersona', () => {
      expect(camposRechazados({ ...NATURAL, tipoPersona: 'EMPRESA' }, EXIGE_RUC)).toEqual([
        'tipoPersona',
      ]);
    });

    it('el documento siempre es obligatorio, con cualquier tipo de persona', () => {
      expect(camposRechazados({ ...JURIDICA, numeroDocumento: '' }, EXIGE_RUC)).toContain(
        'numeroDocumento',
      );
      expect(
        camposRechazados({ ...NATURAL, ruc: null, fechaEmision: null }, NO_EXIGE_RUC),
      ).toContain('fechaEmision');
    });

    it('el apoderado es opcional para los dos tipos de persona', () => {
      const apoderado = {
        tipoDocumento: 'DNI',
        numeroDocumento: '40000002',
        fechaEmision: '2019-05-10',
      };

      expect(camposRechazados({ ...NATURAL, representante: apoderado }, EXIGE_RUC)).toEqual([]);
      expect(camposRechazados({ ...JURIDICA, representante: apoderado }, EXIGE_RUC)).toEqual([]);
      expect(crearIdentidadAdministrado(JURIDICA, EXIGE_RUC).representante).toBeNull();
    });

    it('informa todos los campos a la vez y solo sus nombres, nunca los valores', () => {
      const campos = camposRechazados(
        { ...JURIDICA, ruc: '10400000011', celular: 'x', numeroDocumento: '1' },
        EXIGE_RUC,
      );

      expect(campos).toEqual(expect.arrayContaining(['ruc', 'celular', 'numeroDocumento']));
      expect(campos.join(' ')).not.toContain('10400000011');
    });
  });
});
