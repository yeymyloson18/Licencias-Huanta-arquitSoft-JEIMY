import type { Rol } from '../rol';

/** Datos del token de acceso del personal. Nunca incluye datos personales (principio VII). */
export interface ReclamosAcceso {
  /** Id del usuario. */
  readonly sub: string;
  /** Id de la sesión. */
  readonly sid: string;
  readonly roles: readonly Rol[];
  /** Versión de seguridad del usuario al emitir el token (research.md §R-07). */
  readonly vs: number;
  /** Debe cambiar la clave (FR-022). */
  readonly dcc: boolean;
}

/** Firma y verificación del token de acceso de 15 minutos (research.md §R-05). */
export interface EmisorTokens {
  readonly segundosDeVida: number;
  firmarAcceso(reclamos: ReclamosAcceso): Promise<string>;
  /** Devuelve los reclamos o `null` si el token es inválido, está alterado o venció. */
  verificarAcceso(token: string): Promise<ReclamosAcceso | null>;
}

/** Reclamos del permiso sin datos personales (016, research R-06). */
export interface ReclamosPermiso {
  /** `prp`: PRESENTAR o SUBSANAR. */
  readonly proposito: 'PRESENTAR' | 'SUBSANAR';
  /** `ref`: código de receta (al presentar) o número de expediente (al subsanar). */
  readonly referencia: string;
}

/**
 * Token de identidad del administrado (research §R-03 de la 004): JWT de 30 minutos con audiencia
 * propia, `jti` = id de la verificación y, desde la 016, `prp` y `ref`. Sin datos personales. No sirve
 * como token del personal ni al revés.
 */
export interface EmisorTokensIdentidad {
  readonly segundosDeVidaIdentidad: number;
  firmarIdentidad(verificacionId: string, permiso: ReclamosPermiso): Promise<string>;
  /**
   * Devuelve el id de la verificación o `null` si el token es inválido, de otra audiencia, venció o
   * no trae `prp` y `ref` (emitido antes de la 016): la persona vuelve a verificar su identidad.
   */
  verificarIdentidad(token: string): Promise<string | null>;
}

/**
 * `tokenConsulta` (research §R-08 de la 005): 15 minutos, audiencia propia y el número de expediente
 * como sujeto. Sirve solo para leer ese expediente (por ahora, descargar su esquela).
 */
export interface EmisorTokensConsulta {
  readonly segundosDeVidaConsulta: number;
  firmarConsulta(numeroExpediente: string): Promise<string>;
  /** Devuelve el número de expediente o `null` si el token es inválido, de otra audiencia o venció. */
  verificarConsulta(token: string): Promise<string | null>;
}
