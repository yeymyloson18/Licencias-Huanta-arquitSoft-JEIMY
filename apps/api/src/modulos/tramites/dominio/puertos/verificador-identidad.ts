/**
 * Identidad tal como llega en la solicitud (esquemas `IdentidadSolicitud` y `DatosIdentidad`). Al
 * presentar trae el tipo de persona; al subsanar, no (sale del expediente, 016).
 */
export interface IdentidadSolicitud {
  readonly tipoPersona?: 'NATURAL' | 'JURIDICA';
  readonly tipoDocumento: 'DNI' | 'CE';
  readonly numeroDocumento: string;
  readonly fechaEmision?: string;
  readonly ruc?: string;
  readonly celular: string;
  readonly representante?: {
    readonly tipoDocumento: 'DNI' | 'CE';
    readonly numeroDocumento: string;
    readonly fechaEmision?: string;
  };
}

/** Lo que recuerda el permiso confirmado (016, research R-06). */
export interface PermisoConfirmado {
  readonly proposito: 'PRESENTAR' | 'SUBSANAR';
  /** Código de receta (al presentar) o número de expediente (al subsanar). */
  readonly referencia: string;
  readonly tipoPersona: 'NATURAL' | 'JURIDICA';
  readonly conRuc: boolean;
}

export type ResultadoIdentidad =
  | ({ readonly tipo: 'CONFIRMADA' } & PermisoConfirmado)
  | { readonly tipo: 'NO_CONFIRMADA' }
  | { readonly tipo: 'DATOS_INVALIDOS'; readonly campos: readonly string[] };

/** Mesa de partes: el titular se comprueba con el servicio de identificación, sin código. */
export type ResultadoIdentidadPresencial =
  | { readonly tipo: 'VALIDA' }
  | { readonly tipo: 'NO_COINCIDE' }
  | { readonly tipo: 'NO_DISPONIBLE' }
  | { readonly tipo: 'DATOS_INVALIDOS'; readonly campos: readonly string[] };

/**
 * Puerto: comprueba la identidad del solicitante (lo implementa un adaptador de la fachada de
 * Seguridad). En línea compara con la identidad confirmada con el código (research §R-05).
 */
export interface VerificadorIdentidad {
  confirmarEnLinea(
    verificacionId: string,
    identidad: IdentidadSolicitud,
  ): Promise<ResultadoIdentidad>;
  /**
   * Lo que recuerda el permiso de una verificación confirmada (016, R-07), para subir documentos sin
   * identidad en el cuerpo. `null` si la verificación no existe o no está confirmada.
   */
  leerPermiso(verificacionId: string): Promise<PermisoConfirmado | null>;
  /** `exigeRuc`: el de la receta elegida (016, R-09). */
  verificarPresencial(
    identidad: IdentidadSolicitud,
    exigencias: { readonly exigeRuc: boolean },
  ): Promise<ResultadoIdentidadPresencial>;
}
