import type { EstadoExpediente } from '../servicios/clienteApi';
import { ESTADOS } from './estados';

export type Ruta = 'A' | 'B' | 'C';

export interface RegistroHistorial {
  readonly estado: EstadoExpediente;
  readonly descripcion: string;
  readonly ocurridoEn: string;
}

export type Situacion = 'hecho' | 'actual' | 'pendiente';

/** Una etapa de la línea de tiempo de la consulta (018, data-model "EtapaLinea"). */
export interface EtapaLinea {
  readonly estado: EstadoExpediente;
  readonly descripcion: string;
  /** Solo en las hechas y la actual (del historial). */
  readonly fecha: string | null;
  readonly situacion: Situacion;
}

/**
 * El camino normal de cada ruta, de la presentación al final (research R-12). Se copió de la máquina
 * de estados de la API (`apps/api/src/modulos/tramites/dominio/maquina-estados.ts`) y de cómo se
 * confirma el riesgo (`decisiones-evaluador.ts`): con tasa 0 el expediente pasa de la evaluación a
 * PAGADO sin PENDIENTE_PAGO, y la ruta C (la bodega, gratuita por el TUPA) no tiene pago pendiente.
 * El diagrama de docs/03-diseno-de-software no lo refleja (lo anota el cierre de la 018).
 */
const SECUENCIAS: Readonly<Record<Ruta, readonly EstadoExpediente[]>> = {
  A: [
    'REGISTRADO',
    'EN_EVALUACION',
    'PENDIENTE_PAGO',
    'PAGADO',
    'APROBADO',
    'LICENCIA_EMITIDA',
    'ITSE_POSTERIOR_PENDIENTE',
    'FINALIZADO',
  ],
  B: [
    'REGISTRADO',
    'EN_EVALUACION',
    'PENDIENTE_PAGO',
    'PAGADO',
    'EN_INSPECCION',
    'LICENCIA_EMITIDA',
    'FINALIZADO',
  ],
  C: ['REGISTRADO', 'EN_EVALUACION', 'PAGADO', 'APROBADO', 'LICENCIA_PROVISIONAL'],
};

/** Estados finales: no les falta nada. */
const FINALES: ReadonlySet<EstadoExpediente> = new Set([
  'DENEGADO',
  'DERIVADO_A_FISCALIZACION',
  'FINALIZADO',
]);

const pendientesDe = (estado: EstadoExpediente, ruta: Ruta): readonly EstadoExpediente[] => {
  if (FINALES.has(estado)) {
    return [];
  }
  const secuencia = SECUENCIAS[ruta];
  // Observado: subsanar vuelve a la evaluación, así que lo pendiente empieza ahí.
  if (estado === 'OBSERVADO') {
    return secuencia.slice(secuencia.indexOf('EN_EVALUACION'));
  }
  const posicion = secuencia.indexOf(estado);
  return posicion < 0 ? [] : secuencia.slice(posicion + 1);
};

/**
 * Las etapas de la línea de tiempo (018, FR-016 y research R-12): los registros del historial, en
 * orden y con su fecha, son las hechas, menos el último, que es el actual; después, los estados que
 * siguen en el camino de su ruta, sin fecha. Usa solo lo que ya devuelve la consulta pública.
 */
export const etapasDe = (
  estado: EstadoExpediente,
  ruta: Ruta,
  historial: readonly RegistroHistorial[],
): EtapaLinea[] => {
  const ordenado = [...historial].sort((a, b) => a.ocurridoEn.localeCompare(b.ocurridoEn));
  const ultimo = ordenado.at(-1);
  const coincide = ultimo?.estado === estado;
  const hechas = coincide ? ordenado.slice(0, -1) : ordenado;
  const actual: EtapaLinea = coincide
    ? {
        estado,
        descripcion: ultimo.descripcion,
        fecha: ultimo.ocurridoEn,
        situacion: 'actual',
      }
    : { estado, descripcion: ESTADOS[estado], fecha: null, situacion: 'actual' };
  return [
    ...hechas.map((registro): EtapaLinea => ({
      estado: registro.estado,
      descripcion: registro.descripcion,
      fecha: registro.ocurridoEn,
      situacion: 'hecho',
    })),
    actual,
    ...pendientesDe(estado, ruta).map((pendiente): EtapaLinea => ({
      estado: pendiente,
      descripcion: ESTADOS[pendiente],
      fecha: null,
      situacion: 'pendiente',
    })),
  ];
};
