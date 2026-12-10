/**
 * Jornada laboral del personal (funcionalidad 022): la sesión dura hasta la hora de fin de la
 * jornada, sin cerrarse por inactividad. Si se inicia sesión después de esa hora (horas extra), la
 * sesión dura como máximo `horasFueraDeJornada`. Huanta usa la hora de Lima (UTC−5, sin horario
 * de verano), así que basta un desfase fijo.
 */
export interface JornadaLaboral {
  /** Minutos desde la medianoche local en que termina la jornada (17:00 → 1020). */
  readonly finMinutos: number;
  /** Desfase de la hora local respecto de UTC, en minutos (Lima: −300). */
  readonly desfaseUtcMinutos: number;
  /** Duración máxima de una sesión iniciada después del fin de la jornada. */
  readonly horasFueraDeJornada: number;
}

export const DESFASE_LIMA_MINUTOS = -300;
const MINUTO_MS = 60_000;
const HORA_MS = 60 * MINUTO_MS;

/** Convierte "HH:MM" en minutos desde la medianoche, o `null` si el texto no es una hora válida. */
export const minutosDeHora = (texto: string): number | null => {
  const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(texto);
  if (coincidencia === null) {
    return null;
  }
  return Number(coincidencia[1]) * 60 + Number(coincidencia[2]);
};

/**
 * Momento en que vence una sesión creada en `creadaEn`: el fin de la jornada de ese mismo día local
 * si todavía no llegó; si ya pasó, `creadaEn` más `horasFueraDeJornada`.
 */
export const venceSesionEnJornada = (creadaEn: Date, jornada: JornadaLaboral): Date => {
  const local = new Date(creadaEn.getTime() + jornada.desfaseUtcMinutos * MINUTO_MS);
  const minutosLocales = local.getUTCHours() * 60 + local.getUTCMinutes();
  if (minutosLocales < jornada.finMinutos) {
    const medianocheLocalUtc = Date.UTC(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate(),
    );
    return new Date(
      medianocheLocalUtc + (jornada.finMinutos - jornada.desfaseUtcMinutos) * MINUTO_MS,
    );
  }
  return new Date(creadaEn.getTime() + jornada.horasFueraDeJornada * HORA_MS);
};
