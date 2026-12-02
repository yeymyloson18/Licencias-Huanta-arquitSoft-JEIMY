import { etapasDe, type RegistroHistorial } from './etapas';

// 018 (T041, FR-016 y data-model "EtapaLinea"): las etapas de la línea de tiempo de la consulta.

const registro = (
  estado: RegistroHistorial['estado'],
  dia: number,
  descripcion = `Paso ${estado}`,
): RegistroHistorial => ({
  estado,
  descripcion,
  ocurridoEn: `2026-11-${String(dia).padStart(2, '0')}T15:00:00.000Z`,
});

const situaciones = (etapas: ReturnType<typeof etapasDe>) =>
  etapas.map((etapa) => `${etapa.estado}:${etapa.situacion}`);

describe('etapasDe', () => {
  it('ruta A recién registrada: 1 actual y las 7 que faltan', () => {
    const etapas = etapasDe('REGISTRADO', 'A', [registro('REGISTRADO', 19)]);

    expect(situaciones(etapas)).toEqual([
      'REGISTRADO:actual',
      'EN_EVALUACION:pendiente',
      'PENDIENTE_PAGO:pendiente',
      'PAGADO:pendiente',
      'APROBADO:pendiente',
      'LICENCIA_EMITIDA:pendiente',
      'ITSE_POSTERIOR_PENDIENTE:pendiente',
      'FINALIZADO:pendiente',
    ]);
  });

  it('ruta B en PAGADO: 3 hechas con fecha, PAGADO actual y lo que sigue sin fecha', () => {
    const etapas = etapasDe('PAGADO', 'B', [
      registro('REGISTRADO', 19),
      registro('EN_EVALUACION', 20),
      registro('PENDIENTE_PAGO', 21),
      registro('PAGADO', 22),
    ]);

    expect(situaciones(etapas)).toEqual([
      'REGISTRADO:hecho',
      'EN_EVALUACION:hecho',
      'PENDIENTE_PAGO:hecho',
      'PAGADO:actual',
      'EN_INSPECCION:pendiente',
      'LICENCIA_EMITIDA:pendiente',
      'FINALIZADO:pendiente',
    ]);
    expect(etapas.slice(0, 4).every((etapa) => etapa.fecha !== null)).toBe(true);
    expect(etapas.slice(4).every((etapa) => etapa.fecha === null)).toBe(true);
    expect(etapas[0]?.descripcion).toBe('Paso REGISTRADO');
  });

  it('ruta C (bodega, tasa 0): pasa de evaluación a PAGADO sin pendiente de pago', () => {
    const etapas = etapasDe('EN_EVALUACION', 'C', [
      registro('REGISTRADO', 19),
      registro('EN_EVALUACION', 20),
    ]);

    expect(situaciones(etapas)).toEqual([
      'REGISTRADO:hecho',
      'EN_EVALUACION:actual',
      'PAGADO:pendiente',
      'APROBADO:pendiente',
      'LICENCIA_PROVISIONAL:pendiente',
    ]);
  });

  it('ruta C en LICENCIA_PROVISIONAL: no le falta nada', () => {
    const etapas = etapasDe('LICENCIA_PROVISIONAL', 'C', [
      registro('REGISTRADO', 19),
      registro('EN_EVALUACION', 20),
      registro('PAGADO', 21),
      registro('APROBADO', 22),
      registro('LICENCIA_PROVISIONAL', 23),
    ]);

    expect(etapas.filter((etapa) => etapa.situacion === 'pendiente')).toEqual([]);
    expect(etapas.at(-1)?.situacion).toBe('actual');
  });

  it('OBSERVADO es el actual y lo pendiente sigue desde la evaluación (subsanar vuelve ahí)', () => {
    const etapas = etapasDe('OBSERVADO', 'C', [
      registro('REGISTRADO', 19),
      registro('EN_EVALUACION', 20),
      registro('OBSERVADO', 21),
    ]);

    expect(situaciones(etapas)).toEqual([
      'REGISTRADO:hecho',
      'EN_EVALUACION:hecho',
      'OBSERVADO:actual',
      'EN_EVALUACION:pendiente',
      'PAGADO:pendiente',
      'APROBADO:pendiente',
      'LICENCIA_PROVISIONAL:pendiente',
    ]);
  });

  it.each(['DENEGADO', 'DERIVADO_A_FISCALIZACION', 'FINALIZADO'] as const)(
    '%s no tiene pendientes',
    (estado) => {
      const etapas = etapasDe(estado, 'A', [registro('REGISTRADO', 19), registro(estado, 25)]);

      expect(etapas.filter((etapa) => etapa.situacion === 'pendiente')).toEqual([]);
      expect(etapas.at(-1)).toMatchObject({ estado, situacion: 'actual' });
    },
  );

  it('con observar y subsanar muestra todos los registros y no repite lo que sigue', () => {
    const etapas = etapasDe('EN_EVALUACION', 'B', [
      registro('REGISTRADO', 19),
      registro('EN_EVALUACION', 20),
      registro('OBSERVADO', 21),
      registro('EN_EVALUACION', 22),
    ]);

    expect(situaciones(etapas)).toEqual([
      'REGISTRADO:hecho',
      'EN_EVALUACION:hecho',
      'OBSERVADO:hecho',
      'EN_EVALUACION:actual',
      'PENDIENTE_PAGO:pendiente',
      'PAGADO:pendiente',
      'EN_INSPECCION:pendiente',
      'LICENCIA_EMITIDA:pendiente',
      'FINALIZADO:pendiente',
    ]);
  });

  it('ordena el historial por fecha aunque llegue desordenado', () => {
    const etapas = etapasDe('EN_EVALUACION', 'A', [
      registro('EN_EVALUACION', 20),
      registro('REGISTRADO', 19),
    ]);

    expect(etapas[0]?.estado).toBe('REGISTRADO');
    expect(etapas[1]?.situacion).toBe('actual');
  });

  it('las pendientes usan el nombre del estado de la bandeja', () => {
    const etapas = etapasDe('REGISTRADO', 'A', [registro('REGISTRADO', 19)]);

    expect(etapas[1]).toEqual({
      estado: 'EN_EVALUACION',
      descripcion: 'En evaluación',
      fecha: null,
      situacion: 'pendiente',
    });
  });

  it('sin historial, el estado actual va sin fecha', () => {
    const etapas = etapasDe('REGISTRADO', 'C', []);

    expect(etapas[0]).toEqual({
      estado: 'REGISTRADO',
      descripcion: 'Registrado',
      fecha: null,
      situacion: 'actual',
    });
  });
});
