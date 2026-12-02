/** El semáforo del plazo de un expediente en la bandeja (018, FR-020 y data-model "Semaforo"). */
export interface SemaforoPlazo {
  readonly color: 'rojo' | 'ambar' | 'verde';
  readonly icono: 'alerta' | 'reloj' | 'marca';
  readonly texto: string;
}

/** "Por vencer": el mismo umbral de las alertas de la 006 (FR-028): 2 días hábiles o menos. */
export const DIAS_POR_VENCER = 2;

/**
 * Rojo si el plazo venció, ámbar si vence en 2 días hábiles o menos y verde si está en plazo, siempre
 * con un texto que dice lo mismo que el color. Sin plazo (por ejemplo, ya finalizado), `null`.
 */
export const semaforoDe = (diasHabilesRestantes: number | null): SemaforoPlazo | null => {
  if (diasHabilesRestantes === null) {
    return null;
  }
  if (diasHabilesRestantes < 0) {
    const dias = -diasHabilesRestantes;
    return {
      color: 'rojo',
      icono: 'alerta',
      texto: dias === 1 ? 'Vencido hace 1 día' : `Vencido hace ${String(dias)} días`,
    };
  }
  if (diasHabilesRestantes <= DIAS_POR_VENCER) {
    const texto =
      diasHabilesRestantes === 0
        ? 'Vence hoy'
        : diasHabilesRestantes === 1
          ? 'Vence mañana'
          : `Vence en ${String(diasHabilesRestantes)} días hábiles`;
    return { color: 'ambar', icono: 'reloj', texto };
  }
  return { color: 'verde', icono: 'marca', texto: `${String(diasHabilesRestantes)} días hábiles` };
};
