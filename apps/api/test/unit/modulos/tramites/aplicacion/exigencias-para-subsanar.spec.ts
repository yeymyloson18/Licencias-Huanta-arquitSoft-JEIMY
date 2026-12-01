import { ExigenciasParaSubsanar } from '../../../../../src/modulos/tramites/aplicacion/exigencias-para-subsanar';
import type { DatosDelTitularParaSubsanar } from '../../../../../src/modulos/tramites/dominio/puertos/repositorio-subsanacion';

// Historia 4 de la 016 (T038): lo que exige el expediente a quien lo subsana. Datos FICTICIOS.

const DNI = { tipoDocumento: 'DNI', numeroDocumento: '40000003' } as const;

const conDatos = (datos: DatosDelTitularParaSubsanar | null) => {
  const consultas: unknown[] = [];
  const casoDeUso = new ExigenciasParaSubsanar({
    datosDelTitular: (numero, documento) => {
      consultas.push({ numero, documento });
      return Promise.resolve(datos);
    },
  });
  return { casoDeUso, consultas };
};

describe('ExigenciasParaSubsanar (016, historia 4)', () => {
  it('de un expediente OBSERVADO del titular devuelve su tipo de persona y si exige RUC', async () => {
    const { casoDeUso, consultas } = conDatos({
      estado: 'OBSERVADO',
      tipoPersona: 'NATURAL',
      exigeRuc: false,
    });

    await expect(casoDeUso.ejecutar('EXP-2026-000001', DNI)).resolves.toEqual({
      tipoPersona: 'NATURAL',
      exigeRuc: false,
    });
    expect(consultas).toEqual([{ numero: 'EXP-2026-000001', documento: DNI }]);
  });

  it('de una persona jurídica devuelve JURIDICA', async () => {
    const { casoDeUso } = conDatos({
      estado: 'OBSERVADO',
      tipoPersona: 'JURIDICA',
      exigeRuc: true,
    });

    await expect(casoDeUso.ejecutar('EXP-2026-000001', DNI)).resolves.toMatchObject({
      tipoPersona: 'JURIDICA',
    });
  });

  it.each(['REGISTRADO', 'EN_EVALUACION', 'PENDIENTE_PAGO'] as const)(
    'un expediente %s (no observado) da null',
    async (estado) => {
      const { casoDeUso } = conDatos({ estado, tipoPersona: 'NATURAL', exigeRuc: true });

      await expect(casoDeUso.ejecutar('EXP-2026-000001', DNI)).resolves.toBeNull();
    },
  );

  it('un expediente inexistente o con otro titular da null', async () => {
    const { casoDeUso } = conDatos(null);

    await expect(casoDeUso.ejecutar('EXP-2026-000001', DNI)).resolves.toBeNull();
  });
});
