import type { TipoPersona } from '../identidad-administrado';

// Lo que exige cada trámite a la identidad del administrado (016, research R-03). Es un puerto propio
// de Seguridad: su adaptador llama a las fachadas de Catálogo y de Trámites (principio I), así
// Seguridad no conoce recetas ni expedientes.

export interface ExigenciasParaPresentar {
  /** Si la persona natural debe dar RUC para esta receta. */
  readonly exigeRuc: boolean;
}

export interface ExigenciasParaSubsanar {
  /** El tipo de persona con que se presentó el expediente. */
  readonly tipoPersona: TipoPersona;
  /** `exigeRuc` de la receta guardada al presentar (no la vigente). */
  readonly exigeRuc: boolean;
}

export interface ExigenciasTramite {
  /** `null` si la receta no existe, está desactivada o no se puede presentar. */
  paraPresentar(codigoReceta: string): Promise<ExigenciasParaPresentar | null>;
  /**
   * `null` si el expediente no existe, no está observado o `documento` (tipo y número normalizados)
   * no es el del titular. Nunca dice cuál de las tres.
   */
  paraSubsanar(
    numeroExpediente: string,
    documento: { readonly tipoDocumento: 'DNI' | 'CE'; readonly numeroDocumento: string },
  ): Promise<ExigenciasParaSubsanar | null>;
}
